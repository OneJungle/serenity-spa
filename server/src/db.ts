import { DatabaseSync } from 'node:sqlite';
import path from 'path';
import { fileURLToPath } from 'url';
import fs from 'fs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
// DATA_DIR is optional (e.g. a mounted volume, or an isolated folder for tests); default unchanged.
const dataDir = process.env.DATA_DIR
  ? path.resolve(process.env.DATA_DIR)
  : path.join(__dirname, '..', 'data');
const uploadsDir = path.join(dataDir, 'uploads');

if (!fs.existsSync(dataDir)) fs.mkdirSync(dataDir, { recursive: true });
if (!fs.existsSync(uploadsDir)) fs.mkdirSync(uploadsDir, { recursive: true });

export { uploadsDir };

const dbPath = path.join(dataDir, 'onejspa.db');
export const db = new DatabaseSync(dbPath);

db.exec(`
  CREATE TABLE IF NOT EXISTS bookings (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    ref TEXT NOT NULL UNIQUE,
    name TEXT NOT NULL,
    phone TEXT NOT NULL,
    date TEXT NOT NULL,
    start_time TEXT NOT NULL,
    duration INTEGER NOT NULL CHECK (duration IN (60, 90)),
    notes TEXT DEFAULT '',
    status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'confirmed', 'cancelled')),
    created_at TEXT NOT NULL DEFAULT (datetime('now'))
  );

  CREATE INDEX IF NOT EXISTS idx_bookings_date ON bookings(date);
  CREATE INDEX IF NOT EXISTS idx_bookings_status ON bookings(status);
  CREATE INDEX IF NOT EXISTS idx_bookings_date_status ON bookings(date, status);

  CREATE TABLE IF NOT EXISTS masters (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    slug TEXT NOT NULL UNIQUE,
    name_en TEXT NOT NULL,
    name_zh TEXT NOT NULL,
    title_en TEXT NOT NULL DEFAULT '',
    title_zh TEXT NOT NULL DEFAULT '',
    bio_en TEXT NOT NULL DEFAULT '',
    bio_zh TEXT NOT NULL DEFAULT '',
    avatar_url TEXT NOT NULL DEFAULT '',
    sort_order INTEGER NOT NULL DEFAULT 0,
    active INTEGER NOT NULL DEFAULT 1,
    created_at TEXT NOT NULL DEFAULT (datetime('now'))
  );

  CREATE TABLE IF NOT EXISTS master_photos (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    master_id INTEGER NOT NULL,
    url TEXT NOT NULL,
    caption TEXT NOT NULL DEFAULT '',
    created_at TEXT NOT NULL DEFAULT (datetime('now')),
    FOREIGN KEY (master_id) REFERENCES masters(id) ON DELETE CASCADE
  );

  CREATE TABLE IF NOT EXISTS master_comments (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    master_id INTEGER NOT NULL,
    author_name TEXT NOT NULL,
    body TEXT NOT NULL,
    is_admin INTEGER NOT NULL DEFAULT 0,
    created_at TEXT NOT NULL DEFAULT (datetime('now')),
    FOREIGN KEY (master_id) REFERENCES masters(id) ON DELETE CASCADE
  );

  CREATE INDEX IF NOT EXISTS idx_master_photos_master ON master_photos(master_id);
  CREATE INDEX IF NOT EXISTS idx_master_comments_master ON master_comments(master_id);
`);

/** Migrate existing DBs: add master_id to bookings if missing */
{
  const cols = db.prepare(`PRAGMA table_info(bookings)`).all() as { name: string }[];
  if (!cols.some((c) => c.name === 'master_id')) {
    db.exec(`ALTER TABLE bookings ADD COLUMN master_id INTEGER`);
  }
  db.exec(`CREATE INDEX IF NOT EXISTS idx_bookings_master_date ON bookings(master_id, date)`);
}

export type BookingStatus = 'pending' | 'confirmed' | 'cancelled';

export interface Booking {
  id: number;
  ref: string;
  name: string;
  phone: string;
  date: string;
  start_time: string;
  duration: 60 | 90;
  notes: string;
  status: BookingStatus;
  created_at: string;
  master_id: number | null;
  master_name_en?: string | null;
  master_name_zh?: string | null;
}

export interface Master {
  id: number;
  slug: string;
  name_en: string;
  name_zh: string;
  title_en: string;
  title_zh: string;
  bio_en: string;
  bio_zh: string;
  avatar_url: string;
  sort_order: number;
  active: number;
  created_at: string;
}

export interface MasterPhoto {
  id: number;
  master_id: number;
  url: string;
  caption: string;
  created_at: string;
}

export interface MasterComment {
  id: number;
  master_id: number;
  author_name: string;
  body: string;
  is_admin: number;
  created_at: string;
}

/** Default masters — male presence, discreet tone */
const DEFAULT_MASTERS = [
  {
    slug: 'kai',
    name_en: 'Kai',
    name_zh: 'Kai 師傅',
    title_en: 'Signature bodywork',
    title_zh: '經典手法師傅',
    bio_en:
      'Strong hands. Quiet presence. Specialises in full-body release for men who want clear, respectful men-to-men care.',
    bio_zh: '手法沉穩有力，專長男性全身舒壓。界線清晰，讓你安心放鬆。',
    avatar:
      'https://images.unsplash.com/photo-1506794778202-cad84cf45f1d?auto=format&fit=crop&w=900&q=80',
    photos: [
      {
        url: 'https://images.unsplash.com/photo-1583454110551-21f2fa2afe61?auto=format&fit=crop&w=1200&q=80',
        caption: 'Kai · athletic build · signature touch',
      },
      {
        url: 'https://images.unsplash.com/photo-1605296867304-46d5465a13f1?auto=format&fit=crop&w=1200&q=80',
        caption: 'Deep shoulder & back focus',
      },
    ],
  },
  {
    slug: 'leo',
    name_en: 'Leo',
    name_zh: 'Leo 師傅',
    title_en: 'Deep tissue specialist',
    title_zh: '深層舒壓師傅',
    bio_en:
      'Athletic background. Precise pressure. Ideal for men carrying tension who want a stronger, masculine session.',
    bio_zh: '運動背景，力度精準。適合肩背緊繃、喜歡被按透的男士。',
    avatar:
      'https://images.unsplash.com/photo-1500648767791-00dcc994a43e?auto=format&fit=crop&w=900&q=80',
    photos: [
      {
        url: 'https://images.unsplash.com/photo-1579758629938-03607ccdbaba?auto=format&fit=crop&w=1200&q=80',
        caption: 'Leo · power & precision',
      },
      {
        url: 'https://images.unsplash.com/photo-1599058945522-28d045c58b73?auto=format&fit=crop&w=1200&q=80',
        caption: '90-min deep release energy',
      },
    ],
  },
  {
    slug: 'ren',
    name_en: 'Ren',
    name_zh: 'Ren 師傅',
    title_en: 'Slow sensual ritual',
    title_zh: '慢節奏感性按摩',
    bio_en:
      'Unhurried, sensual in mood — never vulgar. A private hour for men who want atmosphere, breath, and male presence.',
    bio_zh: '節奏緩慢、氣氛感性而不越界。給想要氛圍、呼吸與男性陪伴感的客人。',
    avatar:
      'https://images.unsplash.com/photo-1552374196-c4e7ffc6e126?auto=format&fit=crop&w=900&q=80',
    photos: [
      {
        url: 'https://images.unsplash.com/photo-1618885472179-5e474019f2a9?auto=format&fit=crop&w=1200&q=80',
        caption: 'Ren · slow ritual · soft light',
      },
      {
        url: 'https://images.unsplash.com/photo-1567013127542-490d757e51fc?auto=format&fit=crop&w=1200&q=80',
        caption: 'Aftercare mood',
      },
    ],
  },
];

function syncDefaultMasters() {
  const insert = db.prepare(`
    INSERT INTO masters (slug, name_en, name_zh, title_en, title_zh, bio_en, bio_zh, avatar_url, sort_order)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);
  const update = db.prepare(`
    UPDATE masters SET name_en=?, name_zh=?, title_en=?, title_zh=?, bio_en=?, bio_zh=?, avatar_url=?
    WHERE slug=?
  `);
  const insertPhoto = db.prepare(`
    INSERT INTO master_photos (master_id, url, caption) VALUES (?, ?, ?)
  `);

  for (let i = 0; i < DEFAULT_MASTERS.length; i++) {
    const m = DEFAULT_MASTERS[i];
    const existing = db.prepare(`SELECT id FROM masters WHERE slug = ?`).get(m.slug) as
      | { id: number }
      | undefined;

    let id: number;
    if (!existing) {
      const r = insert.run(
        m.slug,
        m.name_en,
        m.name_zh,
        m.title_en,
        m.title_zh,
        m.bio_en,
        m.bio_zh,
        m.avatar,
        i + 1,
      );
      id = Number(r.lastInsertRowid);
    } else {
      id = existing.id;
      update.run(
        m.name_en,
        m.name_zh,
        m.title_en,
        m.title_zh,
        m.bio_en,
        m.bio_zh,
        m.avatar,
        m.slug,
      );
      // Replace only remote Unsplash placeholders (keep admin uploads)
      db.prepare(
        `DELETE FROM master_photos WHERE master_id = ? AND url LIKE 'https://images.unsplash.com/%'`,
      ).run(id);
    }

    const photoCount = (
      db.prepare(`SELECT COUNT(*) as c FROM master_photos WHERE master_id = ?`).get(id) as {
        c: number;
      }
    ).c;
    if (photoCount === 0) {
      for (const p of m.photos) {
        insertPhoto.run(id, p.url, p.caption);
      }
    }
  }
}

syncDefaultMasters();

/** Shop opens at noon; closes at 02:00 the next calendar day. */
const SHOP_OPEN_MIN = 12 * 60;
const SHOP_DURATION_MIN = 14 * 60;

export const START_SLOTS = [
  '12:00',
  '13:00',
  '14:00',
  '15:00',
  '16:00',
  '17:00',
  '18:00',
  '19:00',
  '20:00',
  '21:00',
  '22:00',
  '23:00',
  '00:00',
  '01:00',
] as const;

export function timeToMinutes(time: string): number {
  const [h, m] = time.split(':').map(Number);
  return h * 60 + m;
}

/** Minutes after shop open (12:00 noon baseline, includes times after midnight). */
export function shopOffsetMinutes(time: string): number {
  const m = timeToMinutes(time);
  if (m >= SHOP_OPEN_MIN) return m - SHOP_OPEN_MIN;
  return 24 * 60 - SHOP_OPEN_MIN + m;
}

export function minutesToTime(mins: number): string {
  const h = Math.floor(mins / 60);
  const m = mins % 60;
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
}

export function occupiedSlots(startTime: string, duration: number): string[] {
  const start = timeToMinutes(startTime);
  const slotsNeeded = duration / 60;
  const slots: string[] = [];
  for (let i = 0; i < slotsNeeded; i++) {
    slots.push(minutesToTime(start + i * 60));
  }
  return slots;
}

export function rangesOverlap(
  aStart: string,
  aDuration: number,
  bStart: string,
  bDuration: number,
): boolean {
  const a0 = timeToMinutes(aStart);
  const a1 = a0 + aDuration;
  const b0 = timeToMinutes(bStart);
  const b1 = b0 + bDuration;
  return a0 < b1 && b0 < a1;
}

export function generateRef(date: string): string {
  const compact = date.replace(/-/g, '');
  const prefix = `SP-${compact}`;
  const row = db
    .prepare(`SELECT COUNT(*) as count FROM bookings WHERE ref LIKE ?`)
    .get(`${prefix}%`) as { count: number };
  const seq = String(row.count + 1).padStart(2, '0');
  return `${prefix}-${seq}`;
}

export function getActiveBookingsForDate(date: string, masterId?: number): Booking[] {
  if (masterId != null) {
    return db
      .prepare(
        `SELECT * FROM bookings
         WHERE date = ? AND master_id = ? AND status != 'cancelled'
         ORDER BY start_time`,
      )
      .all(date, masterId) as unknown as Booking[];
  }
  return db
    .prepare(
      `SELECT * FROM bookings WHERE date = ? AND status != 'cancelled' ORDER BY start_time`,
    )
    .all(date) as unknown as Booking[];
}

export function getAvailability(date: string, masterId: number) {
  const bookings = getActiveBookingsForDate(date, masterId);
  const slots = START_SLOTS.map((time) => {
    const start = shopOffsetMinutes(time);
    const can60 = start + 60 <= SHOP_DURATION_MIN;
    const can90 = start + 90 <= SHOP_DURATION_MIN;

    const conflict60 =
      can60 &&
      bookings.some((b) => rangesOverlap(time, 60, b.start_time, b.duration));
    const conflict90 =
      can90 &&
      bookings.some((b) => rangesOverlap(time, 90, b.start_time, b.duration));

    const booked = bookings.some((b) =>
      occupiedSlots(b.start_time, b.duration).includes(time),
    );

    return {
      time,
      booked,
      available60: can60 && !conflict60,
      available90: can90 && !conflict90,
    };
  });

  return {
    date,
    masterId,
    slots,
    fullyBooked: !slots.some((s) => s.available60),
  };
}

/** Next N days of free start times for a master (for public teaser) */
export function getMasterAvailabilityPreview(
  masterId: number,
  fromDate: string,
  days: number,
  duration: 60 | 90 = 60,
) {
  const result: { date: string; slots: string[] }[] = [];
  const [y0, m0, d0] = fromDate.split('-').map(Number);

  for (let i = 0; i < days; i++) {
    const dt = new Date(Date.UTC(y0, m0 - 1, d0 + i));
    const date = dt.toISOString().slice(0, 10);
    const avail = getAvailability(date, masterId);
    const slots = avail.slots
      .filter((s) => (duration === 90 ? s.available90 : s.available60))
      .map((s) => s.time);
    if (slots.length > 0) {
      result.push({ date, slots });
    }
  }

  return result;
}
export function getMasterBundle(masterId: number) {
  const master = db.prepare(`SELECT * FROM masters WHERE id = ?`).get(masterId) as
    | Master
    | undefined;
  if (!master) return null;
  const photos = db
    .prepare(`SELECT * FROM master_photos WHERE master_id = ? ORDER BY id DESC`)
    .all(masterId) as unknown as MasterPhoto[];
  const comments = db
    .prepare(`SELECT * FROM master_comments WHERE master_id = ? ORDER BY created_at DESC`)
    .all(masterId) as unknown as MasterComment[];
  return { master, photos, comments };
}
