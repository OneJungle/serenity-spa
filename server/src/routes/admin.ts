import { Router, Request, Response, NextFunction } from 'express';
import { z } from 'zod';
import multer from 'multer';
import path from 'path';
import fs from 'fs';
import {
  db,
  uploadsDir,
  getMasterBundle,
  type Master,
} from '../db.js';
import { listDeskBookings } from '../desk-bookings.js';
import { imageBytesMatch, isSafeStoredMediaUrl, resolveAdminPassword, safeEqual } from '../security.js';

export const adminRouter = Router();

function requireAuth(req: Request, res: Response, next: NextFunction) {
  if (req.session?.authenticated) {
    return next();
  }
  return res.status(401).json({ error: 'Unauthorized' });
}

/**
 * Only these raster types are accepted, and the stored extension comes from the validated type —
 * never from the client-supplied file name (so a ".html" or ".svg" can not be stored and served).
 */
const IMAGE_EXTENSIONS: Record<string, string> = {
  'image/jpeg': '.jpg',
  'image/png': '.png',
  'image/webp': '.webp',
  'image/gif': '.gif',
  'image/avif': '.avif',
};

function imageExtension(mimetype: string): string | null {
  return Object.prototype.hasOwnProperty.call(IMAGE_EXTENSIONS, mimetype)
    ? IMAGE_EXTENSIONS[mimetype]
    : null;
}

function readFilePrefix(filePath: string, length: number): Buffer {
  const fd = fs.openSync(filePath, 'r');
  try {
    const buf = Buffer.alloc(length);
    const read = fs.readSync(fd, buf, 0, length, 0);
    return buf.subarray(0, read);
  } finally {
    fs.closeSync(fd);
  }
}

const storedMediaUrl = z.string().trim().max(500).refine(isSafeStoredMediaUrl, {
  message: 'Photo address must be an /uploads file or an https URL.',
});

const storage = multer.diskStorage({
  destination: (_req, _file, cb) => cb(null, uploadsDir),
  filename: (_req, file, cb) => {
    const ext = imageExtension(file.mimetype) ?? '.jpg';
    const safe = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}${ext}`;
    cb(null, safe);
  },
});

const upload = multer({
  storage,
  limits: { fileSize: 8 * 1024 * 1024 },
  fileFilter: (_req, file, cb) => {
    if (!imageExtension(file.mimetype)) {
      cb(new Error('Only JPEG, PNG, WebP, GIF or AVIF images are allowed.'));
      return;
    }
    cb(null, true);
  },
});

adminRouter.post('/login', (req: Request, res: Response) => {
  const schema = z.object({ password: z.string().min(1).max(512) });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ error: 'Password required.' });
  }

  const expected = resolveAdminPassword();
  if (!expected.ok) {
    // Fail closed: no built-in default password exists. The reason is logged, never the value.
    console.error(`[security] admin login refused: ${expected.reason}`);
    return res.status(503).json({
      error: 'Admin login is disabled until a strong ADMIN_PASSWORD is configured on the server.',
    });
  }
  if (!safeEqual(parsed.data.password, expected.password)) {
    return res.status(401).json({ error: 'Incorrect password.' });
  }

  // New session id on privilege change (prevents session fixation).
  req.session.regenerate((regenerateError) => {
    if (regenerateError) {
      console.error('[security] session regenerate failed', regenerateError);
      return res.status(500).json({ error: 'Could not start a session.' });
    }
    req.session.authenticated = true;
    return req.session.save((saveError) => {
      if (saveError) {
        console.error('[security] session save failed', saveError);
        return res.status(500).json({ error: 'Could not start a session.' });
      }
      return res.json({ ok: true });
    });
  });
});

adminRouter.post('/logout', (req: Request, res: Response) => {
  req.session.destroy(() => {
    res.clearCookie('connect.sid');
    res.json({ ok: true });
  });
});

adminRouter.get('/me', (req: Request, res: Response) => {
  return res.json({ authenticated: Boolean(req.session?.authenticated) });
});

adminRouter.get('/bookings', requireAuth, async (_req: Request, res: Response) => {
  try {
    const data = await listDeskBookings();
    return res.json(data);
  } catch (error) {
    // Upstream error text (Supabase / network) stays in the server log, not in the response.
    console.error('[admin] desk bookings failed:', error instanceof Error ? error.message : error);
    const notConfigured =
      error instanceof Error && error.message.startsWith('Desk Supabase is not configured');
    return res.status(503).json({
      error: notConfigured
        ? 'Desk bookings are not configured on this server.'
        : 'Could not load desk bookings.',
    });
  }
});

adminRouter.patch('/bookings/:id', requireAuth, (_req: Request, res: Response) => {
  return res.status(405).json({ error: 'Website admin bookings are read-only. Change them on the desk.' });
});

/* ——— Masters ——— */

adminRouter.get('/masters', requireAuth, (_req: Request, res: Response) => {
  const masters = db
    .prepare(`SELECT * FROM masters ORDER BY sort_order ASC, id ASC`)
    .all() as unknown as Master[];
  const items = masters.map((m) => getMasterBundle(m.id)!);
  return res.json({ masters: items });
});

adminRouter.post('/masters', requireAuth, (req: Request, res: Response) => {
  const schema = z.object({
    slug: z.string().trim().min(1).max(60).regex(/^[a-z0-9-]+$/),
    name_en: z.string().trim().min(1).max(80),
    name_zh: z.string().trim().min(1).max(80),
    title_en: z.string().trim().max(120).optional().default(''),
    title_zh: z.string().trim().max(120).optional().default(''),
    bio_en: z.string().trim().max(1000).optional().default(''),
    bio_zh: z.string().trim().max(1000).optional().default(''),
    avatar_url: storedMediaUrl.optional().default(''),
  });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ error: 'Invalid master data.', details: parsed.error.flatten() });
  }
  const d = parsed.data;
  try {
    const maxSort = (
      db.prepare(`SELECT COALESCE(MAX(sort_order), 0) as m FROM masters`).get() as { m: number }
    ).m;
    const result = db
      .prepare(
        `INSERT INTO masters (slug, name_en, name_zh, title_en, title_zh, bio_en, bio_zh, avatar_url, sort_order)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      )
      .run(
        d.slug,
        d.name_en,
        d.name_zh,
        d.title_en,
        d.title_zh,
        d.bio_en,
        d.bio_zh,
        d.avatar_url,
        maxSort + 1,
      );
    return res.status(201).json({ master: getMasterBundle(Number(result.lastInsertRowid)) });
  } catch {
    return res.status(409).json({ error: 'Slug already exists.' });
  }
});

adminRouter.post(
  '/masters/:id/photos',
  requireAuth,
  (req: Request, res: Response, next: NextFunction) => {
    upload.single('photo')(req, res, (err) => {
      if (err) return res.status(400).json({ error: err.message || 'Upload failed.' });
      next();
    });
  },
  (req: Request, res: Response) => {
    const id = Number(req.params.id);
    if (!id) return res.status(400).json({ error: 'Invalid id.' });
    const master = db.prepare(`SELECT id FROM masters WHERE id = ?`).get(id);
    if (!master) return res.status(404).json({ error: 'Master not found.' });
    if (!req.file) return res.status(400).json({ error: 'No photo uploaded.' });

    const header = readFilePrefix(req.file.path, 32);
    if (!imageBytesMatch(req.file.mimetype, header)) {
      fs.unlinkSync(req.file.path);
      return res.status(400).json({ error: 'The file content does not match an allowed image type.' });
    }

    const url = `/uploads/${req.file.filename}`;
    const caption = String(req.body.caption || '').slice(0, 200);
    const result = db
      .prepare(`INSERT INTO master_photos (master_id, url, caption) VALUES (?, ?, ?)`)
      .run(id, url, caption);

    // If no avatar yet, use this photo
    const m = db.prepare(`SELECT avatar_url FROM masters WHERE id = ?`).get(id) as {
      avatar_url: string;
    };
    if (!m.avatar_url) {
      db.prepare(`UPDATE masters SET avatar_url = ? WHERE id = ?`).run(url, id);
    }

    const photo = db
      .prepare(`SELECT * FROM master_photos WHERE id = ?`)
      .get(Number(result.lastInsertRowid));
    return res.status(201).json({ photo, master: getMasterBundle(id) });
  },
);

adminRouter.delete('/masters/photos/:photoId', requireAuth, (req: Request, res: Response) => {
  const photoId = Number(req.params.photoId);
  const photo = db.prepare(`SELECT * FROM master_photos WHERE id = ?`).get(photoId) as
    | { id: number; url: string; master_id: number }
    | undefined;
  if (!photo) return res.status(404).json({ error: 'Photo not found.' });

  db.prepare(`DELETE FROM master_photos WHERE id = ?`).run(photoId);
  if (photo.url.startsWith('/uploads/')) {
    const filePath = path.join(uploadsDir, path.basename(photo.url));
    fs.unlink(filePath, () => undefined);
  }
  return res.json({ ok: true, master: getMasterBundle(photo.master_id) });
});

adminRouter.post('/masters/:id/comments', requireAuth, (req: Request, res: Response) => {
  const id = Number(req.params.id);
  if (!id) return res.status(400).json({ error: 'Invalid id.' });
  const master = db.prepare(`SELECT id FROM masters WHERE id = ?`).get(id);
  if (!master) return res.status(404).json({ error: 'Master not found.' });

  const schema = z.object({
    author_name: z.string().trim().min(1).max(80).optional().default('One J Spa'),
    body: z.string().trim().min(1).max(800),
  });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: 'Invalid comment.' });

  const result = db
    .prepare(
      `INSERT INTO master_comments (master_id, author_name, body, is_admin) VALUES (?, ?, ?, 1)`,
    )
    .run(id, parsed.data.author_name, parsed.data.body);

  const comment = db
    .prepare(`SELECT * FROM master_comments WHERE id = ?`)
    .get(Number(result.lastInsertRowid));
  return res.status(201).json({ comment, master: getMasterBundle(id) });
});

adminRouter.delete('/masters/comments/:commentId', requireAuth, (req: Request, res: Response) => {
  const commentId = Number(req.params.commentId);
  const comment = db.prepare(`SELECT * FROM master_comments WHERE id = ?`).get(commentId) as
    | { id: number; master_id: number }
    | undefined;
  if (!comment) return res.status(404).json({ error: 'Comment not found.' });
  db.prepare(`DELETE FROM master_comments WHERE id = ?`).run(commentId);
  return res.json({ ok: true, master: getMasterBundle(comment.master_id) });
});

adminRouter.patch('/masters/:id', requireAuth, (req: Request, res: Response) => {
  const id = Number(req.params.id);
  const schema = z.object({
    active: z.union([z.literal(0), z.literal(1)]).optional(),
    name_en: z.string().trim().min(1).max(80).optional(),
    name_zh: z.string().trim().min(1).max(80).optional(),
    title_en: z.string().trim().max(120).optional(),
    title_zh: z.string().trim().max(120).optional(),
    bio_en: z.string().trim().max(1000).optional(),
    bio_zh: z.string().trim().max(1000).optional(),
    avatar_url: storedMediaUrl.optional(),
  });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: 'Invalid data.' });

  const existing = db.prepare(`SELECT * FROM masters WHERE id = ?`).get(id) as Master | undefined;
  if (!existing) return res.status(404).json({ error: 'Master not found.' });

  const next = { ...existing, ...parsed.data };
  db.prepare(
    `UPDATE masters SET name_en=?, name_zh=?, title_en=?, title_zh=?, bio_en=?, bio_zh=?, avatar_url=?, active=? WHERE id=?`,
  ).run(
    next.name_en,
    next.name_zh,
    next.title_en,
    next.title_zh,
    next.bio_en,
    next.bio_zh,
    next.avatar_url,
    next.active,
    id,
  );
  return res.json({ master: getMasterBundle(id) });
});
