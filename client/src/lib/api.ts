const API_BASE = '';

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const headers: HeadersInit = { ...(init?.headers || {}) };
  if (init?.body && !(init.body instanceof FormData)) {
    (headers as Record<string, string>)['Content-Type'] = 'application/json';
  }

  const res = await fetch(`${API_BASE}${path}`, {
    credentials: 'include',
    ...init,
    headers,
  });

  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error((data as { error?: string }).error || `Request failed (${res.status})`);
  }
  return data as T;
}

export interface SlotAvailability {
  time: string;
  booked: boolean;
  available60: boolean;
  available90: boolean;
}

export interface AvailabilityResponse {
  date: string;
  past: boolean;
  fullyBooked: boolean;
  slots: SlotAvailability[];
}

export interface MonthAvailability {
  year: number;
  month: number;
  pastDates: string[];
  fullyBookedDates: string[];
}

export interface Booking {
  id: number;
  ref: string;
  name: string;
  phone: string;
  date: string;
  start_time: string;
  duration: 60 | 90;
  notes: string;
  status: 'pending' | 'confirmed' | 'cancelled';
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

export interface MasterBundle {
  master: Master;
  photos: MasterPhoto[];
  comments: MasterComment[];
}

export function fetchAvailability(date: string, masterId: number) {
  return request<AvailabilityResponse>(
    `/api/availability?date=${date}&masterId=${masterId}`,
  );
}

export function fetchMonthAvailability(
  year: number,
  month: number,
  masterId: number,
  duration?: 60 | 90,
) {
  const dur = duration ? `&duration=${duration}` : '';
  return request<MonthAvailability>(
    `/api/availability/month?year=${year}&month=${month}&masterId=${masterId}${dur}`,
  );
}

export function createBooking(payload: {
  name: string;
  phone: string;
  date: string;
  start_time: string;
  duration: 60 | 90;
  master_id: number;
  notes?: string;
}) {
  return request<{ booking: Booking }>('/api/bookings', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export function fetchMasters() {
  return request<{ masters: MasterBundle[] }>('/api/masters');
}

export function fetchMasterAvailability(
  masterId: number,
  opts?: { from?: string; days?: number; duration?: 60 | 90 },
) {
  const params = new URLSearchParams();
  if (opts?.from) params.set('from', opts.from);
  if (opts?.days) params.set('days', String(opts.days));
  if (opts?.duration) params.set('duration', String(opts.duration));
  const q = params.toString();
  return request<{
    masterId: number;
    from: string;
    days: number;
    duration: number;
    availability: { date: string; slots: string[] }[];
  }>(`/api/masters/${masterId}/availability${q ? `?${q}` : ''}`);
}

export function postMasterComment(masterId: number, author_name: string, body: string) {
  return request<{ comment: MasterComment }>(`/api/masters/${masterId}/comments`, {
    method: 'POST',
    body: JSON.stringify({ author_name, body }),
  });
}

export function adminLogin(password: string) {
  return request<{ ok: boolean }>('/api/admin/login', {
    method: 'POST',
    body: JSON.stringify({ password }),
  });
}

export function adminLogout() {
  return request<{ ok: boolean }>('/api/admin/logout', { method: 'POST' });
}

export function adminMe() {
  return request<{ authenticated: boolean }>('/api/admin/me');
}

export interface DeskBooking {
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
}

export function adminBookings() {
  return request<{
    today: DeskBooking[];
    upcoming: DeskBooking[];
    todayDate: string;
  }>('/api/admin/bookings');
}

export function adminMasters() {
  return request<{ masters: MasterBundle[] }>('/api/admin/masters');
}

export function adminAddMaster(payload: {
  slug: string;
  name_en: string;
  name_zh: string;
  title_en?: string;
  title_zh?: string;
  bio_en?: string;
  bio_zh?: string;
  avatar_url?: string;
}) {
  return request<{ master: MasterBundle }>('/api/admin/masters', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export function adminUploadPhoto(masterId: number, file: File, caption = '') {
  const fd = new FormData();
  fd.append('photo', file);
  fd.append('caption', caption);
  return request<{ photo: MasterPhoto; master: MasterBundle }>(
    `/api/admin/masters/${masterId}/photos`,
    { method: 'POST', body: fd },
  );
}

export function adminDeletePhoto(photoId: number) {
  return request<{ ok: boolean; master: MasterBundle }>(`/api/admin/masters/photos/${photoId}`, {
    method: 'DELETE',
  });
}

export function adminAddComment(masterId: number, body: string, author_name?: string) {
  return request<{ comment: MasterComment; master: MasterBundle }>(
    `/api/admin/masters/${masterId}/comments`,
    {
      method: 'POST',
      body: JSON.stringify({ body, author_name }),
    },
  );
}

export function adminDeleteComment(commentId: number) {
  return request<{ ok: boolean; master: MasterBundle }>(
    `/api/admin/masters/comments/${commentId}`,
    { method: 'DELETE' },
  );
}

export function adminPatchMaster(id: number, data: Partial<Master>) {
  return request<{ master: MasterBundle }>(`/api/admin/masters/${id}`, {
    method: 'PATCH',
    body: JSON.stringify(data),
  });
}
