import dotenv from 'dotenv';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const here = path.dirname(fileURLToPath(import.meta.url));
const manageEnv = path.resolve(here, '../../manage/.env.local');
if (fs.existsSync(manageEnv)) {
  dotenv.config({ path: manageEnv });
}

export type DeskBooking = {
  id: string;
  ref: string;
  name: string;
  phone: string;
  date: string;
  start_time: string;
  duration: number;
  notes: string;
  status: 'pending' | 'confirmed' | 'completed' | 'cancelled';
  source: 'desk' | 'website';
  staff_name: string;
  service_name: string;
};

type RawBooking = {
  id: string;
  guest_name: string;
  guest_phone: string;
  starts_at: string;
  ends_at: string;
  status: DeskBooking['status'];
  notes?: string | null;
  source?: string | null;
  staff: { name: string } | { name: string }[] | null;
  services: { name: string; duration_minutes: number } | { name: string; duration_minutes: number }[] | null;
};

function one<T>(value: T | T[] | null | undefined): T | null {
  if (!value) return null;
  return Array.isArray(value) ? (value[0] ?? null) : value;
}

function hktDate(iso: string): string {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Hong_Kong',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(new Date(iso));
}

function hktTime(iso: string): string {
  return new Intl.DateTimeFormat('en-GB', {
    timeZone: 'Asia/Hong_Kong',
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
  }).format(new Date(iso));
}

function todayHkt(): string {
  return hktDate(new Date().toISOString());
}

function deskConfig(): { url: string; key: string } | null {
  const url = process.env.SUPABASE_URL || process.env.NEXT_PUBLIC_SUPABASE_URL || '';
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY || '';
  if (!url || !key || url.includes('YOUR_PROJECT') || key.includes('your-service-role')) return null;
  return { url: url.replace(/\/$/, ''), key };
}

async function selectBookings(config: { url: string; key: string }, columns: string): Promise<RawBooking[]> {
  const endpoint = new URL('/rest/v1/bookings', config.url);
  endpoint.searchParams.set('select', columns);
  endpoint.searchParams.set('order', 'starts_at.asc');
  endpoint.searchParams.set('limit', '500');
  const response = await fetch(endpoint, {
    headers: {
      apikey: config.key,
      Authorization: `Bearer ${config.key}`,
      Accept: 'application/json',
    },
  });
  const body = (await response.json().catch(() => ({}))) as { message?: string } | RawBooking[];
  if (!response.ok) {
    const message = !Array.isArray(body) && body.message ? body.message : `Supabase request failed (${response.status})`;
    throw new Error(message);
  }
  return Array.isArray(body) ? body : [];
}

function toDeskBooking(row: RawBooking): DeskBooking | null {
  const staff = one(row.staff);
  const service = one(row.services);
  if (!staff) return null;
  const start = new Date(row.starts_at).getTime();
  const end = new Date(row.ends_at).getTime();
  const duration = service?.duration_minutes ?? Math.max(Math.round((end - start) / 60000), 0);
  return {
    id: row.id,
    ref: row.id.slice(0, 8).toUpperCase(),
    name: row.guest_name,
    phone: row.guest_phone,
    date: hktDate(row.starts_at),
    start_time: hktTime(row.starts_at),
    duration,
    notes: row.notes ?? '',
    status: row.status,
    source: row.source === 'website' ? 'website' : 'desk',
    staff_name: staff.name,
    service_name: service?.name ?? '',
  };
}

export async function listDeskBookings(): Promise<{
  today: DeskBooking[];
  upcoming: DeskBooking[];
  todayDate: string;
}> {
  const config = deskConfig();
  if (!config) {
    throw new Error('Desk Supabase is not configured on the website server.');
  }

  const withNotes =
    'id, guest_name, guest_phone, starts_at, ends_at, status, notes, source, staff(name), services(name, duration_minutes)';
  const plain = 'id, guest_name, guest_phone, starts_at, ends_at, status, staff(name), services(name, duration_minutes)';

  let rows: RawBooking[];
  try {
    rows = await selectBookings(config, withNotes);
  } catch (error) {
    const message = error instanceof Error ? error.message.toLowerCase() : '';
    if (!message.includes('notes') && !message.includes('source')) throw error;
    rows = await selectBookings(config, plain);
  }

  const todayDate = todayHkt();
  const bookings = rows.flatMap((row) => {
    const booking = toDeskBooking(row);
    return booking ? [booking] : [];
  });
  const active = bookings.filter((booking) => booking.status !== 'cancelled' && booking.date >= todayDate);
  return {
    today: active.filter((booking) => booking.date === todayDate),
    upcoming: active,
    todayDate,
  };
}
