import { Router, Request, Response } from 'express';
import { z } from 'zod';
import { db, getMasterBundle, getMasterAvailabilityPreview, type Master } from '../db.js';

export const mastersRouter = Router();

const HKT_OFFSET_MS = 8 * 60 * 60 * 1000;

function todayInHKT(): string {
  const now = new Date(Date.now() + HKT_OFFSET_MS);
  return now.toISOString().slice(0, 10);
}

mastersRouter.get('/', (_req: Request, res: Response) => {
  const masters = db
    .prepare(`SELECT * FROM masters WHERE active = 1 ORDER BY sort_order ASC, id ASC`)
    .all() as unknown as Master[];

  const items = masters.map((m) => {
    const bundle = getMasterBundle(m.id)!;
    return bundle;
  });

  return res.json({ masters: items });
});

mastersRouter.get('/:id/availability', (req: Request, res: Response) => {
  const id = Number(req.params.id);
  if (!id) return res.status(400).json({ error: 'Invalid id.' });

  const master = db
    .prepare(`SELECT id FROM masters WHERE id = ? AND active = 1`)
    .get(id) as { id: number } | undefined;
  if (!master) return res.status(404).json({ error: 'Master not found.' });

  const from = String(req.query.from || todayInHKT());
  if (!/^\d{4}-\d{2}-\d{2}$/.test(from)) {
    return res.status(400).json({ error: 'Invalid from date.' });
  }

  const dayCount = Math.min(Math.max(Number(req.query.days) || 7, 1), 14);
  const durationRaw = Number(req.query.duration);
  const duration: 60 | 90 = durationRaw === 90 ? 90 : 60;

  const preview = getMasterAvailabilityPreview(id, from, dayCount, duration);
  return res.json({ masterId: id, from, days: dayCount, duration, availability: preview });
});

mastersRouter.get('/:id', (req: Request, res: Response) => {
  const id = Number(req.params.id);
  if (!id) return res.status(400).json({ error: 'Invalid id.' });
  const bundle = getMasterBundle(id);
  if (!bundle || !bundle.master.active) {
    return res.status(404).json({ error: 'Master not found.' });
  }
  return res.json(bundle);
});

mastersRouter.post('/:id/comments', (req: Request, res: Response) => {
  const id = Number(req.params.id);
  if (!id) return res.status(400).json({ error: 'Invalid id.' });

  const master = db.prepare(`SELECT id FROM masters WHERE id = ? AND active = 1`).get(id);
  if (!master) return res.status(404).json({ error: 'Master not found.' });

  const schema = z.object({
    author_name: z.string().trim().min(1).max(80),
    body: z.string().trim().min(1).max(800),
  });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ error: 'Invalid comment.' });
  }

  const result = db
    .prepare(
      `INSERT INTO master_comments (master_id, author_name, body, is_admin) VALUES (?, ?, ?, 0)`,
    )
    .run(id, parsed.data.author_name, parsed.data.body);

  const comment = db
    .prepare(`SELECT * FROM master_comments WHERE id = ?`)
    .get(Number(result.lastInsertRowid));

  return res.status(201).json({ comment });
});
