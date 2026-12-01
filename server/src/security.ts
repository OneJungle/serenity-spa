import crypto from 'node:crypto';
import type { Request, RequestHandler } from 'express';

/**
 * Hardening helpers for the public site server: response headers, CSP, rate limiting and
 * credential handling. No third-party packages — everything here is small and unit-tested.
 */

const sha256 = (value: string): string =>
  crypto.createHash('sha256').update(value, 'utf8').digest('hex');

/**
 * SHA-256 of passwords / secrets that were PUBLISHED in this (public) repository's README,
 * .env.example or old source. They must never protect anything in production. Only hashes are
 * kept here so the values are not repeated in new code.
 */
const PUBLISHED_ADMIN_PASSWORDS = new Set([
  '190a627cb9c903aaac58879e7142da0cb9d0b8ad6593d0e794237b0cc767047c',
  'da7438354b7ce5068f4e6493f366e477ec56c9c067b7d61a3947a3cd30167498',
]);
const PUBLISHED_SESSION_SECRETS = new Set([
  '4379f1d3e102f6f3dc9be78a6c1e221d37a1cc459d398b53a436c3eabe27381f',
  '4e7cf35384a5368f7e4d9945375d2705bbb1c6f1fb6d251859816eb948b3ea91',
  'ebc4b60e4891b44516ef92aac476b1f1dffd8be1c2f1353561d8613c6c87d7c5',
]);

type Env = Record<string, string | undefined>;

/** True on Railway (or anywhere NODE_ENV=production). Local `npm run dev` is not production-like. */
export function isProductionLike(env: Env = process.env): boolean {
  return (
    env.NODE_ENV === 'production' ||
    Boolean(env.RAILWAY_ENVIRONMENT_NAME || env.RAILWAY_ENVIRONMENT || env.RAILWAY_PROJECT_ID)
  );
}

export type AdminPasswordState =
  | { ok: true; password: string }
  | { ok: false; reason: 'missing' | 'published-default' };

/**
 * The admin password comes only from ADMIN_PASSWORD. There is no built-in fallback. In a
 * production-like environment a password that is published in the repository is refused.
 */
export function resolveAdminPassword(env: Env = process.env): AdminPasswordState {
  const value = env.ADMIN_PASSWORD ?? '';
  if (!value) return { ok: false, reason: 'missing' };
  if (isProductionLike(env) && PUBLISHED_ADMIN_PASSWORDS.has(sha256(value))) {
    return { ok: false, reason: 'published-default' };
  }
  return { ok: true, password: value };
}

/**
 * Session signing secret. A missing, short (<16) or published value is replaced by a random
 * per-boot secret: sessions live in memory anyway, so this only means "log in again after a
 * restart" and removes any guessable default.
 */
export function resolveSessionSecret(env: Env = process.env): {
  secret: string;
  source: 'env' | 'random';
} {
  const value = env.SESSION_SECRET ?? '';
  if (value.length >= 16 && !PUBLISHED_SESSION_SECRETS.has(sha256(value))) {
    return { secret: value, source: 'env' };
  }
  return { secret: crypto.randomBytes(32).toString('hex'), source: 'random' };
}

/** Constant-time string comparison (compares fixed-length digests, so length does not leak). */
export function safeEqual(a: string, b: string): boolean {
  const da = crypto.createHash('sha256').update(a, 'utf8').digest();
  const db = crypto.createHash('sha256').update(b, 'utf8').digest();
  return crypto.timingSafeEqual(da, db);
}

/* ——— Rate limiting ——— */

interface Bucket {
  count: number;
  resetAt: number;
}

/** Fixed-window, in-memory limiter. One instance per protected endpoint. */
export class RateLimiter {
  private readonly buckets = new Map<string, Bucket>();
  private readonly windowMs: number;
  private readonly max: number;
  private readonly clock: () => number;

  constructor(options: { windowMs: number; max: number; clock?: () => number }) {
    this.windowMs = options.windowMs;
    this.max = options.max;
    this.clock = options.clock ?? Date.now;
  }

  /** Seconds the caller still has to wait, or 0 when it may proceed. */
  retryAfterSeconds(key: string): number {
    const now = this.clock();
    const bucket = this.buckets.get(key);
    if (!bucket || bucket.resetAt <= now) return 0;
    return bucket.count >= this.max ? Math.max(1, Math.ceil((bucket.resetAt - now) / 1000)) : 0;
  }

  hit(key: string): void {
    const now = this.clock();
    this.prune(now);
    const bucket = this.buckets.get(key);
    if (!bucket || bucket.resetAt <= now) {
      this.buckets.set(key, { count: 1, resetAt: now + this.windowMs });
    } else {
      bucket.count += 1;
    }
  }

  reset(key: string): void {
    this.buckets.delete(key);
  }

  private prune(now: number): void {
    if (this.buckets.size < 5_000) return;
    for (const [key, bucket] of this.buckets) {
      if (bucket.resetAt <= now) this.buckets.delete(key);
    }
    // Hard ceiling so a flood of distinct keys cannot grow memory without bound.
    if (this.buckets.size > 50_000) this.buckets.clear();
  }
}

function clientKey(req: Request): string {
  return req.ip || req.socket.remoteAddress || 'unknown';
}

/**
 * Counts every request per client IP. When `resetOnSuccess` is set, a 2xx response clears the
 * counter (used for login, so only repeated failures lock a client out). Counting happens on
 * entry, so parallel guesses cannot slip past the limit.
 */
export function limitRequests(
  limiter: RateLimiter,
  message: string,
  options: { resetOnSuccess?: boolean } = {},
): RequestHandler {
  return (req, res, next) => {
    const key = clientKey(req);
    const wait = limiter.retryAfterSeconds(key);
    if (wait > 0) {
      res.setHeader('Retry-After', String(wait));
      res.status(429).json({ error: message });
      return;
    }
    limiter.hit(key);
    if (options.resetOnSuccess) {
      res.on('finish', () => {
        if (res.statusCode >= 200 && res.statusCode < 300) limiter.reset(key);
      });
    }
    next();
  };
}

/* ——— Response headers ——— */

export type CspMode = 'enforce' | 'report-only' | 'off';

export function resolveCspMode(env: Env = process.env): CspMode {
  const raw = (env.CSP_MODE ?? '').trim().toLowerCase();
  if (raw === 'off' || raw === 'report-only') return raw;
  return 'enforce';
}

function originOf(url: string | undefined): string | null {
  if (!url) return null;
  try {
    return new URL(url).origin;
  } catch {
    return null;
  }
}

/**
 * Content-Security-Policy for the built SPA. Allow-list is derived from what the client really
 * loads: its own bundle, Google Fonts, the Google Maps embed, Cloudflare Turnstile and Supabase.
 * `CSP_CONNECT_SRC_EXTRA` (space separated origins) can add endpoints without a code change.
 */
export function buildContentSecurityPolicy(env: Env = process.env): string {
  const connect = new Set<string>(["'self'", 'https://*.supabase.co', 'wss://*.supabase.co']);
  for (const url of [env.VITE_SUPABASE_URL, env.VITE_BOOKING_FUNCTION_URL]) {
    const origin = originOf(url);
    if (origin) connect.add(origin);
  }
  for (const extra of (env.CSP_CONNECT_SRC_EXTRA ?? '').split(/\s+/)) {
    if (extra) connect.add(extra);
  }

  const directives: Record<string, string[]> = {
    'default-src': ["'self'"],
    'script-src': ["'self'", 'https://challenges.cloudflare.com'],
    'style-src': ["'self'", "'unsafe-inline'", 'https://fonts.googleapis.com'],
    'font-src': ["'self'", 'data:', 'https://fonts.gstatic.com'],
    'img-src': ["'self'", 'data:', 'blob:', 'https:'],
    'media-src': ["'self'", 'blob:'],
    'connect-src': [...connect],
    'frame-src': [
      'https://challenges.cloudflare.com',
      'https://www.google.com',
      'https://maps.google.com',
    ],
    'manifest-src': ["'self'"],
    'worker-src': ["'self'", 'blob:'],
    'object-src': ["'none'"],
    'base-uri': ["'self'"],
    'form-action': ["'self'"],
    'frame-ancestors': ["'none'"],
  };
  return Object.entries(directives)
    .map(([name, sources]) => `${name} ${sources.join(' ')}`)
    .join('; ');
}

/** Policy for files in /uploads: if one is ever opened directly it can run nothing. */
export const UPLOADS_CSP = "default-src 'none'; img-src 'self'; style-src 'unsafe-inline'; sandbox";

export function securityHeaders(options: { csp?: string; cspReportOnly?: boolean } = {}): RequestHandler {
  return (req, res, next) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    res.setHeader('X-Frame-Options', 'DENY');
    res.setHeader(
      'Permissions-Policy',
      'camera=(), microphone=(), geolocation=(), payment=(), usb=(), interest-cohort=()',
    );
    // Browsers ignore HSTS over plain HTTP; only send it when the request really was HTTPS.
    if (req.secure) res.setHeader('Strict-Transport-Security', 'max-age=15552000');
    if (options.csp) {
      res.setHeader(
        options.cspReportOnly ? 'Content-Security-Policy-Report-Only' : 'Content-Security-Policy',
        options.csp,
      );
    }
    next();
  };
}
