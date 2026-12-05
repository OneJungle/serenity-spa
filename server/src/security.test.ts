import { describe, test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  RateLimiter,
  buildContentSecurityPolicy,
  imageBytesMatch,
  isProductionLike,
  isSafeStoredMediaUrl,
  resolveAdminPassword,
  resolveCspMode,
  resolveSessionSecret,
  safeEqual,
} from './security.js';

// The credentials that used to be published in README / source. Built from parts on purpose so
// this file does not re-introduce the literal into the repository.
const OLD_PUBLIC_ADMIN_PASSWORD = ['ember', 'admin', '2026'].join('-');
const OLD_PUBLIC_SESSION_SECRET = ['onejspa', 'dev', 'secret'].join('-');
const STRONG_PASSWORD = 'unit-test-only-' + 'x7Qm2vLp9';

describe('isProductionLike', () => {
  test('NODE_ENV=production or any Railway variable counts', () => {
    assert.equal(isProductionLike({ NODE_ENV: 'production' }), true);
    assert.equal(isProductionLike({ RAILWAY_ENVIRONMENT_NAME: 'production' }), true);
    assert.equal(isProductionLike({ RAILWAY_PROJECT_ID: 'abc' }), true);
  });
  test('plain local development does not', () => {
    assert.equal(isProductionLike({}), false);
    assert.equal(isProductionLike({ NODE_ENV: 'development' }), false);
  });
});

describe('resolveAdminPassword', () => {
  test('there is no built-in fallback: unset means login is not possible', () => {
    assert.deepEqual(resolveAdminPassword({}), { ok: false, reason: 'missing' });
    assert.deepEqual(resolveAdminPassword({ NODE_ENV: 'production' }), {
      ok: false,
      reason: 'missing',
    });
  });
  test('the old published password is refused in production-like environments', () => {
    const result = resolveAdminPassword({
      NODE_ENV: 'production',
      ADMIN_PASSWORD: OLD_PUBLIC_ADMIN_PASSWORD,
    });
    assert.deepEqual(result, { ok: false, reason: 'published-default' });
  });
  test('the .env.example placeholder is refused in production too', () => {
    const result = resolveAdminPassword({
      RAILWAY_ENVIRONMENT_NAME: 'production',
      ADMIN_PASSWORD: 'change-me-to-a-strong-password',
    });
    assert.deepEqual(result, { ok: false, reason: 'published-default' });
  });
  test('a configured password works in production and in development', () => {
    assert.deepEqual(resolveAdminPassword({ NODE_ENV: 'production', ADMIN_PASSWORD: STRONG_PASSWORD }), {
      ok: true,
      password: STRONG_PASSWORD,
    });
    assert.deepEqual(resolveAdminPassword({ ADMIN_PASSWORD: STRONG_PASSWORD }), {
      ok: true,
      password: STRONG_PASSWORD,
    });
  });
  test('in local development an explicitly configured value is honoured', () => {
    assert.equal(resolveAdminPassword({ ADMIN_PASSWORD: OLD_PUBLIC_ADMIN_PASSWORD }).ok, true);
  });
  test('production refuses a password shorter than 16 characters', () => {
    assert.deepEqual(resolveAdminPassword({ NODE_ENV: 'production', ADMIN_PASSWORD: 'short-password' }), {
      ok: false,
      reason: 'too-short',
    });
    assert.equal(
      resolveAdminPassword({ NODE_ENV: 'production', ADMIN_PASSWORD: '1234567890abcdef' }).ok,
      true,
    );
    assert.equal(resolveAdminPassword({ ADMIN_PASSWORD: 'short-password' }).ok, true);
  });
});

describe('image and media checks', () => {
  test('file headers must match the declared image type', () => {
    assert.equal(imageBytesMatch('image/png', Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])), true);
    assert.equal(imageBytesMatch('image/jpeg', Buffer.from([0xff, 0xd8, 0xff, 0xe0])), true);
    assert.equal(imageBytesMatch('image/gif', Buffer.from('GIF89a')), true);
    assert.equal(
      imageBytesMatch('image/webp', Buffer.concat([Buffer.from('RIFF'), Buffer.alloc(4), Buffer.from('WEBP')])),
      true,
    );
    assert.equal(imageBytesMatch('image/avif', Buffer.concat([Buffer.alloc(4), Buffer.from('ftypavis')])), true);
    assert.equal(imageBytesMatch('image/png', Buffer.from('<html></html>')), false);
    assert.equal(imageBytesMatch('text/html', Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])), false);
  });
  test('stored photo addresses are limited to /uploads files and https URLs', () => {
    assert.equal(isSafeStoredMediaUrl(''), true);
    assert.equal(isSafeStoredMediaUrl('/uploads/1700000000000-ab12cd.png'), true);
    assert.equal(isSafeStoredMediaUrl('https://cdn.example.com/photo.jpg'), true);
    for (const bad of [
      'javascript:alert(1)',
      'data:image/png;base64,aaaa',
      'http://cdn.example.com/a.jpg',
      '//cdn.example.com/a.jpg',
      '/uploads/../secret.jpg',
      '/uploads/a.html',
      'https://user:pass@cdn.example.com/a.jpg',
    ]) {
      assert.equal(isSafeStoredMediaUrl(bad), false, bad);
    }
  });
});

describe('resolveSessionSecret', () => {
  test('a long custom secret is used as-is', () => {
    const secret = 'a-long-enough-custom-secret-value';
    assert.deepEqual(resolveSessionSecret({ SESSION_SECRET: secret }), { secret, source: 'env' });
  });
  test('missing, short or published secrets are replaced by a random one', () => {
    for (const value of [undefined, '', 'short', OLD_PUBLIC_SESSION_SECRET]) {
      const result = resolveSessionSecret({ SESSION_SECRET: value });
      assert.equal(result.source, 'random');
      assert.match(result.secret, /^[0-9a-f]{64}$/);
      assert.notEqual(result.secret, OLD_PUBLIC_SESSION_SECRET);
    }
  });
  test('random secrets differ between calls', () => {
    assert.notEqual(resolveSessionSecret({}).secret, resolveSessionSecret({}).secret);
  });
});

describe('safeEqual', () => {
  test('equal strings match, different strings and different lengths do not (and never throw)', () => {
    assert.equal(safeEqual('abc', 'abc'), true);
    assert.equal(safeEqual('abc', 'abd'), false);
    assert.equal(safeEqual('abc', 'abcd'), false);
    assert.equal(safeEqual('', 'x'), false);
    assert.equal(safeEqual('密碼', '密碼'), true);
  });
});

describe('RateLimiter', () => {
  test('allows `max` hits per window, then reports how long to wait', () => {
    let now = 1_000_000;
    const limiter = new RateLimiter({ windowMs: 60_000, max: 3, clock: () => now });
    for (let i = 0; i < 3; i++) {
      assert.equal(limiter.retryAfterSeconds('ip'), 0);
      limiter.hit('ip');
    }
    assert.equal(limiter.retryAfterSeconds('ip'), 60);
    now += 30_000;
    assert.equal(limiter.retryAfterSeconds('ip'), 30);
  });
  test('the window expires and keys are independent', () => {
    let now = 0;
    const limiter = new RateLimiter({ windowMs: 1_000, max: 1, clock: () => now });
    limiter.hit('a');
    assert.ok(limiter.retryAfterSeconds('a') > 0);
    assert.equal(limiter.retryAfterSeconds('b'), 0);
    now += 1_001;
    assert.equal(limiter.retryAfterSeconds('a'), 0);
  });
  test('reset clears a key', () => {
    const limiter = new RateLimiter({ windowMs: 60_000, max: 1 });
    limiter.hit('a');
    assert.ok(limiter.retryAfterSeconds('a') > 0);
    limiter.reset('a');
    assert.equal(limiter.retryAfterSeconds('a'), 0);
  });
});

describe('Content-Security-Policy', () => {
  const csp = buildContentSecurityPolicy({});
  const directive = (name: string) =>
    csp
      .split('; ')
      .find((d) => d.startsWith(`${name} `))
      ?.slice(name.length + 1);

  test('blocks framing, plugins and base-tag tricks', () => {
    assert.equal(directive('frame-ancestors'), "'none'");
    assert.equal(directive('object-src'), "'none'");
    assert.equal(directive('base-uri'), "'self'");
    assert.equal(directive('form-action'), "'self'");
  });
  test('scripts: own origin + Turnstile only, no inline / eval', () => {
    const scripts = directive('script-src') ?? '';
    assert.equal(scripts, "'self' https://challenges.cloudflare.com");
    assert.ok(!scripts.includes('unsafe-inline') && !scripts.includes('unsafe-eval'));
  });
  test('allows exactly the third parties the client uses', () => {
    assert.match(directive('style-src') ?? '', /https:\/\/fonts\.googleapis\.com/);
    assert.match(directive('font-src') ?? '', /https:\/\/fonts\.gstatic\.com/);
    assert.match(directive('frame-src') ?? '', /https:\/\/www\.google\.com/);
    assert.match(directive('frame-src') ?? '', /https:\/\/challenges\.cloudflare\.com/);
    assert.match(directive('connect-src') ?? '', /https:\/\/\*\.supabase\.co/);
  });
  test('extra connect origins come from env; junk is ignored', () => {
    const custom = buildContentSecurityPolicy({
      VITE_SUPABASE_URL: 'https://db.example.org/rest/v1',
      VITE_BOOKING_FUNCTION_URL: 'not a url',
      CSP_CONNECT_SRC_EXTRA: 'https://api.example.net  wss://rt.example.net',
    });
    assert.match(custom, /connect-src [^;]*https:\/\/db\.example\.org(?=[ ;]|$)/);
    assert.match(custom, /connect-src [^;]*https:\/\/api\.example\.net/);
    assert.match(custom, /connect-src [^;]*wss:\/\/rt\.example\.net/);
    assert.ok(!custom.includes('not a url'));
  });
  test('CSP_MODE defaults to enforce and accepts report-only / off', () => {
    assert.equal(resolveCspMode({}), 'enforce');
    assert.equal(resolveCspMode({ CSP_MODE: 'weird' }), 'enforce');
    assert.equal(resolveCspMode({ CSP_MODE: 'Report-Only' }), 'report-only');
    assert.equal(resolveCspMode({ CSP_MODE: 'off' }), 'off');
  });
});

describe('repository hygiene', () => {
  test('no published default credential remains in server source', () => {
    const srcDir = path.dirname(fileURLToPath(import.meta.url));
    const files: string[] = [];
    const walk = (dir: string) => {
      for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
        const full = path.join(dir, entry.name);
        if (entry.isDirectory()) walk(full);
        else if (entry.name.endsWith('.ts')) files.push(full);
      }
    };
    walk(srcDir);
    assert.ok(files.length > 3);
    for (const file of files) {
      const text = fs.readFileSync(file, 'utf8');
      assert.ok(!text.includes(OLD_PUBLIC_ADMIN_PASSWORD), `${path.basename(file)} contains the old default admin password`);
      assert.ok(!text.includes(OLD_PUBLIC_SESSION_SECRET), `${path.basename(file)} contains the old default session secret`);
    }
  });
});
