import { supabase } from './supabase';

export interface WebsiteStaff {
  id: string;
  name: string;
}

export interface WebsiteBooking {
  id: string;
  staffName: string;
  date: string;
  startTime: string;
  duration: 60 | 90;
  name: string;
  email: string;
  confirmUrl?: string;
}

export interface BookingLinkResult {
  status: 'confirmed' | 'cancelled';
  name: string;
  date: string;
  startTime: string;
  staffName: string;
}

function client() {
  if (!supabase) throw new Error('Supabase is not configured.');
  return supabase;
}

export async function fetchWebsiteStaff(duration: 60 | 90): Promise<WebsiteStaff[]> {
  const { data, error } = await client().rpc('website_staff', { p_duration: duration });
  if (error) throw new Error(error.message);
  return (data ?? []) as WebsiteStaff[];
}

export async function fetchWebsiteSlots(
  duration: 60 | 90,
  day: string,
  staffId: string,
): Promise<string[]> {
  const { data, error } = await client().rpc('website_open_slots', {
    p_duration: duration,
    p_day: day,
    p_staff: staffId,
  });
  if (error) throw new Error(error.message);
  return ((data ?? []) as { start_time: string }[]).map((row) => row.start_time);
}

export async function fetchWebsiteFullDates(
  duration: 60 | 90,
  staffId: string,
  year: number,
  month: number,
): Promise<string[]> {
  const { data, error } = await client().rpc('website_full_dates', {
    p_duration: duration,
    p_staff: staffId,
    p_year: year,
    p_month: month,
  });
  if (error) throw new Error(error.message);
  return ((data ?? []) as { day: string }[]).map((row) => row.day);
}

const EMAIL_PATTERN = /^[a-z0-9._%+\-]+@[a-z0-9.\-]+\.[a-z]{2,}$/i;

export function isValidEmail(value: string) {
  const email = value.trim().toLowerCase();
  return email.length <= 200 && EMAIL_PATTERN.test(email);
}

function bookingEndpoint() {
  const supabaseUrl = import.meta.env.VITE_SUPABASE_URL as string | undefined;
  const anonKey = import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined;
  const endpoint =
    (import.meta.env.VITE_BOOKING_FUNCTION_URL as string | undefined) ||
    (supabaseUrl ? `${supabaseUrl.replace(/\/$/, '')}/functions/v1/website-booking` : '');
  if (!endpoint || !anonKey) throw new Error('Supabase is not configured.');
  return { endpoint, anonKey };
}

async function postBooking(body: Record<string, unknown>) {
  const { endpoint, anonKey } = bookingEndpoint();
  const response = await fetch(endpoint, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      apikey: anonKey,
      Authorization: `Bearer ${anonKey}`,
    },
    body: JSON.stringify(body),
  });
  const payload = (await response.json().catch(() => ({}))) as {
    error?: string;
    id?: string;
    image?: string;
    staff_name?: string;
    date?: string;
    start_time?: string;
    duration?: 60 | 90;
    name?: string;
    email?: string;
    confirmUrl?: string;
  };
  return { response, payload };
}

export async function fetchBookingChallenge(): Promise<{ id: string; image: string }> {
  const { response, payload } = await postBooking({ purpose: 'challenge' });
  if (!response.ok || !payload.id || !payload.image) throw new Error(payload.error || 'invalid booking');
  return { id: payload.id, image: payload.image };
}

export async function createWebsiteBooking(input: {
  name: string;
  phone: string;
  email: string;
  duration: 60 | 90;
  staffId: string;
  date: string;
  startTime: string;
  notes: string;
  turnstileToken: string;
  locale: string;
  challengeId: string;
  answer: string;
}): Promise<WebsiteBooking> {
  const { response, payload } = await postBooking({
    name: input.name,
    phone: input.phone,
    email: input.email,
    duration: input.duration,
    staffId: input.staffId,
    date: input.date,
    startTime: input.startTime,
    notes: input.notes,
    turnstileToken: input.turnstileToken,
    locale: input.locale,
    challengeId: input.challengeId,
    answer: input.answer,
  });
  if (!response.ok || !payload.id) throw new Error(payload.error || 'invalid booking');
  return {
    id: payload.id,
    staffName: payload.staff_name || '',
    date: payload.date || input.date,
    startTime: payload.start_time || input.startTime,
    duration: payload.duration || input.duration,
    name: payload.name || input.name,
    email: payload.email || input.email,
    confirmUrl: payload.confirmUrl,
  };
}

const linkRequests = new Map<string, Promise<BookingLinkResult>>();

export function applyBookingLink(action: 'confirm' | 'cancel', token: string): Promise<BookingLinkResult> {
  const key = `${action}:${token}`;
  const existing = linkRequests.get(key);
  if (existing) return existing;

  const request = applyBookingLinkOnce(action, token);
  linkRequests.set(key, request);
  return request;
}

async function applyBookingLinkOnce(action: 'confirm' | 'cancel', token: string): Promise<BookingLinkResult> {
  const { data, error } = await client().rpc(
    action === 'confirm' ? 'website_confirm_booking' : 'website_cancel_booking',
    { p_token: token },
  );
  if (error) throw new Error(error.message);
  const row = data as {
    status: 'confirmed' | 'cancelled';
    name: string;
    date: string;
    start_time: string;
    staff_name: string;
  };
  return {
    status: row.status,
    name: row.name,
    date: row.date,
    startTime: row.start_time,
    staffName: row.staff_name,
  };
}
