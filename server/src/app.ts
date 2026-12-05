import express from 'express';
import cors from 'cors';
import session from 'express-session';
import cookieParser from 'cookie-parser';
import path from 'path';
import { fileURLToPath } from 'url';
import { apiRouter } from './routes/api.js';
import { adminRouter } from './routes/admin.js';
import { mastersRouter } from './routes/masters.js';
import { uploadsDir } from './db.js';
import {
  RateLimiter,
  UPLOADS_CSP,
  buildContentSecurityPolicy,
  isProductionLike,
  limitRequests,
  resolveAdminPassword,
  resolveCspMode,
  resolveSessionSecret,
  securityHeaders,
} from './security.js';

declare module 'express-session' {
  interface SessionData {
    authenticated?: boolean;
  }
}

const __dirname = path.dirname(fileURLToPath(import.meta.url));

export interface CreateAppOptions {
  /** Directory holding the built SPA. Defaults to client/dist next to this server. */
  clientDist?: string;
}

/** Builds the Express app without listening, so tests can mount it on an ephemeral port. */
export function createApp(options: CreateAppOptions = {}): express.Express {
  const app = express();
  const production = isProductionLike();
  const CLIENT_ORIGIN = process.env.CLIENT_ORIGIN || 'http://localhost:5173';

  app.disable('x-powered-by');
  // Railway terminates TLS in front of us: trust exactly one proxy hop so req.ip, req.secure
  // (Secure cookies, HSTS) and the rate limiter see the real client.
  if (production) app.set('trust proxy', 1);

  const cspMode = resolveCspMode();
  app.use(
    securityHeaders({
      csp: cspMode === 'off' ? undefined : buildContentSecurityPolicy(),
      cspReportOnly: cspMode === 'report-only',
    }),
  );

  app.use(
    cors({
      origin: CLIENT_ORIGIN,
      credentials: true,
    }),
  );
  app.use(express.json({ limit: '100kb' }));
  app.use(cookieParser());

  const sessionSecret = resolveSessionSecret();
  if (production) {
    if (sessionSecret.source === 'random') {
      console.warn(
        '[security] SESSION_SECRET is missing, shorter than 16 characters or a published default; using a random per-boot secret (admin sessions reset on restart).',
      );
    }
    const admin = resolveAdminPassword();
    if (!admin.ok) {
      const reason =
        admin.reason === 'missing'
          ? 'ADMIN_PASSWORD is not set'
          : admin.reason === 'too-short'
            ? 'ADMIN_PASSWORD is shorter than 16 characters'
            : 'ADMIN_PASSWORD is a value that is published in the repository';
      console.warn(
        `[security] Admin login is DISABLED: ${reason}. Set a strong ADMIN_PASSWORD of at least 16 characters in the service variables.`,
      );
    }
  }

  app.use(
    session({
      secret: sessionSecret.secret,
      resave: false,
      saveUninitialized: false,
      cookie: {
        httpOnly: true,
        sameSite: 'lax',
        // 'auto' = Secure whenever the request arrived over HTTPS (needs trust proxy, set above).
        secure: production ? 'auto' : false,
        maxAge: 1000 * 60 * 60 * 12,
      },
    }),
  );

  // Abuse protection for the two public write paths. In-memory is fine: one Railway instance.
  const loginLimiter = new RateLimiter({ windowMs: 15 * 60 * 1000, max: 10 });
  const commentLimiter = new RateLimiter({ windowMs: 15 * 60 * 1000, max: 5 });
  app.post(
    '/api/admin/login',
    limitRequests(loginLimiter, 'Too many login attempts. Please try again later.', {
      resetOnSuccess: true,
    }),
  );
  app.post(
    '/api/masters/:id/comments',
    limitRequests(commentLimiter, 'Too many comments. Please try again later.'),
  );
  // Public reads share one process and a synchronous SQLite database. Health checks and the
  // admin API are not counted here. Sixty per minute leaves room for a shared network.
  const publicReadLimiter = new RateLimiter({ windowMs: 60 * 1000, max: 60 });
  const limitPublicReads = limitRequests(publicReadLimiter, 'Too many requests. Please try again later.');
  const limitGet: express.RequestHandler = (req, res, next) => {
    if (req.method !== 'GET') return next();
    return limitPublicReads(req, res, next);
  };
  app.use('/api/masters', limitGet);
  app.use('/api/availability', limitGet);
  app.use('/api/admin', (_req, res, next) => {
    res.setHeader('Cache-Control', 'no-store');
    next();
  });

  app.use(
    '/uploads',
    express.static(uploadsDir, {
      setHeaders: (res) => {
        res.setHeader('Content-Security-Policy', UPLOADS_CSP);
      },
    }),
  );

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true, brand: 'One J Spa' });
  });

  app.use('/api/masters', mastersRouter);
  app.use('/api', apiRouter);
  app.use('/api/admin', adminRouter);

  const clientDist = options.clientDist ?? path.join(__dirname, '..', '..', 'client', 'dist');
  app.use(express.static(clientDist));
  app.get(/^(?!\/api)(?!\/uploads).*/, (_req, res, next) => {
    res.sendFile(path.join(clientDist, 'index.html'), (err) => {
      if (err) next();
    });
  });

  app.use(
    (
      err: Error & { type?: string },
      _req: express.Request,
      res: express.Response,
      _next: express.NextFunction,
    ) => {
      if (err.type === 'entity.parse.failed') {
        res.status(400).json({ error: 'Invalid JSON body.' });
        return;
      }
      if (err.type === 'entity.too.large') {
        res.status(413).json({ error: 'Request body too large.' });
        return;
      }
      console.error(err);
      res.status(500).json({ error: 'Internal server error' });
    },
  );

  return app;
}
