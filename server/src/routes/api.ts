import { Router, Request, Response } from 'express';
import { db, getAvailability, type Master } from '../db.js';

export const apiRouter = Router();

const HKT_OFFSET_MS = 8 * 60 * 60 * 1000;

function todayInHKT(): string {
  const now = new Date(Date.now() + HKT_OFFSET_MS);
  return now.toISOString().slice(0, 10);
}

function isPastDate(date: string): boolean {
  return date < todayInHKT();
}

function parseMasterId(raw: unknown): number | null {
  const id = Number(raw);
  if (!id || !Number.isInteger(id)) return null;
  return id;
}

function requireActiveMaster(masterId: number): Master | null {
  return (
    (db
      .prepare(`SELECT * FROM masters WHERE id = ? AND active = 1`)
      .get(masterId) as Master | undefined) ?? null
  );
}

apiRouter.get('/availability', (req: Request, res: Response) => {
  const date = String(req.query.date || '');
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) {
    return res.status(400).json({ error: 'Invalid date. Use YYYY-MM-DD.' });
  }

  const masterId = parseMasterId(req.query.masterId);
  if (!masterId) {
    return res.status(400).json({ error: 'masterId is required.' });
  }
  if (!requireActiveMaster(masterId)) {
    return res.status(404).json({ error: 'Master not found.' });
  }

  const availability = getAvailability(date, masterId);
  const past = isPastDate(date);

  return res.json({
    ...availability,
    past,
    slots: availability.slots.map((s) => ({
      ...s,
      available60: past ? false : s.available60,
      available90: past ? false : s.available90,
    })),
    fullyBooked: past || availability.fullyBooked,
  });
});

apiRouter.get('/availability/month', (req: Request, res: Response) => {
  const year = Number(req.query.year);
  const month = Number(req.query.month); // 1-12
  if (
    !Number.isInteger(year) ||
    !Number.isInteger(month) ||
    year < 2000 ||
    year > 2100 ||
    month < 1 ||
    month > 12
  ) {
    return res.status(400).json({ error: 'Invalid year/month.' });
  }

  const masterId = parseMasterId(req.query.masterId);
  if (!masterId) {
    return res.status(400).json({ error: 'masterId is required.' });
  }
  if (!requireActiveMaster(masterId)) {
    return res.status(404).json({ error: 'Master not found.' });
  }

  const durationRaw = Number(req.query.duration);
  const duration: 60 | 90 = durationRaw === 90 ? 90 : 60;

  const daysInMonth = new Date(year, month, 0).getDate();
  const today = todayInHKT();
  const fullyBookedDates: string[] = [];
  const pastDates: string[] = [];

  for (let d = 1; d <= daysInMonth; d++) {
    const date = `${year}-${String(month).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
    if (date < today) {
      pastDates.push(date);
      continue;
    }
    const avail = getAvailability(date, masterId);
    const hasSlot = avail.slots.some((s) =>
      duration === 90 ? s.available90 : s.available60,
    );
    if (!hasSlot) fullyBookedDates.push(date);
  }

  return res.json({ year, month, masterId, pastDates, fullyBookedDates });
});

apiRouter.post('/bookings', (_req: Request, res: Response) => {
  return res.status(410).json({
    error: 'Website bookings are saved in the desk system.',
  });
});

// Retired together with POST /bookings. This used to return a whole booking row (name, phone,
// notes) to anyone who guessed a reference like SP-YYYYMMDD-NN. Nothing in the client calls it.
apiRouter.get('/bookings/:ref', (_req: Request, res: Response) => {
  return res.status(410).json({
    error: 'Website bookings are saved in the desk system.',
  });
});
