import { isChineseLocale } from './languages';

export function pickZhEn(zh: string, en: string, lng: string): string {
  return isChineseLocale(lng) ? zh : en;
}

export function pickLocalizedField<T extends { name_zh: string; name_en: string }>(
  item: T,
  lng: string,
): string {
  return isChineseLocale(lng) ? item.name_zh : item.name_en;
}

export function pickLocalizedMasterFields(
  bundle: {
    master: { name_zh: string; name_en: string; title_zh: string; title_en: string; bio_zh: string; bio_en: string };
  },
  lng: string,
) {
  const zh = isChineseLocale(lng);
  const m = bundle.master;
  return {
    name: zh ? m.name_zh : m.name_en,
    title: zh ? m.title_zh : m.title_en,
    bio: zh ? m.bio_zh : m.bio_en,
  };
}

export function pickBookingMasterName(
  booking: { master_name_zh?: string | null; master_name_en?: string | null },
  lng: string,
): string {
  const zh = isChineseLocale(lng);
  if (zh) return booking.master_name_zh || booking.master_name_en || '—';
  return booking.master_name_en || booking.master_name_zh || '—';
}
