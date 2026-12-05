export const BRAND = 'One J Spa';
export const BRAND_SHORT = 'One J';

/**
 * Temporary: hide marketing / master placeholder photos.
 * Set to `true` when you have real photos ready.
 */
export const SHOW_CONTENT_IMAGES = false;

/** Content images — empty while SHOW_CONTENT_IMAGES is false */
export const images = {
  /** Put your hero photo at `client/public/hero.jpg` (or set a URL when SHOW_CONTENT_IMAGES is true). */
  hero: '/hero.jpg',
  philosophy: '',
  service60: '',
  service90: '',
  arrival: '',
  tea: '',
  session: '',
  shower: '',
  rest: '',
  trust: '',
  recruit: '',
} as const;

/** Captions kept for when images return */
export const imageCaptions = {
  hero: {
    en: 'A private hour for men — strength, warmth, no judgment.',
    zh: '專屬男士的私人時光——力量、溫暖、沒有評判。',
  },
  philosophy: {
    en: 'Care shaped around you. Touch that understands your body.',
    zh: '為你照料。懂得你身體的觸感。',
  },
  service60: {
    en: '60-minute signature massage — tailored to the male physique.',
    zh: '60分鐘經典按摩——專為男性體格而設。',
  },
  service90: {
    en: '90-minute deep release — pressure, recovery, total unwind.',
    zh: '90分鐘深層舒壓——力度、復原、徹底放鬆。',
  },
  arrival: {
    en: 'Arrive discreetly at Causeway Bay. We receive you in private.',
    zh: '低調抵達銅鑼灣。我們在私密空間迎接你。',
  },
  tea: {
    en: 'A quiet welcome — settle, breathe, then the hands begin.',
    zh: '安靜的迎賓——先靜下心，再開始療程。',
  },
  session: {
    en: 'Lights low. A male master. Your body, finally listened to.',
    zh: '燈光調暗。男師傅。讓身體終於被好好對待。',
  },
  shower: {
    en: 'Private shower after the session — rinse, reset, feel yourself again.',
    zh: '療程後私人淋浴——洗去餘溫，重新感受自己。',
  },
  rest: {
    en: 'Linger a moment. Leave clearer than you arrived.',
    zh: '稍作歇息。離開時，比來時更清晰。',
  },
  trust: {
    en: 'Discretion first — a private space for men.',
    zh: '私隱至上——低調的男士私人空間。',
  },
  recruit: {
    en: 'Hiring male masters who respect privacy and craft.',
    zh: '招聘重視私隱與手法的男師傅。',
  },
} as const;

export const WHATSAPP = '85293502200';
export const WHATSAPP_LINK = `https://wa.me/${WHATSAPP}`;
export const PHONE_DISPLAY = '9350 2200';
export const ADDRESS_EN = '8/F Gold Swan Commercial Building, Hennessy Road, Hong Kong';
export const ADDRESS_TC = '銅鑼灣軒尼詩道 金鵝商業中心8樓全層';
export const ADDRESS_DETAIL_EN = 'Hennessy Road · Gold Swan Commercial Building · 8/F';
export const ADDRESS_DETAIL_TC = '銅鑼灣軒尼詩道 · 金鵝商業中心 · 8樓全層';
/** Named place Google can resolve. A bare coordinate shows "無法載入地點資料". */
const MAPS_PLACE = 'Gold Swan Commercial Building, 438 Hennessy Road, Causeway Bay, Hong Kong';
const MAPS_QUERY = encodeURIComponent(MAPS_PLACE);

export const MAPS_LINK = `https://www.google.com/maps/search/?api=1&query=${MAPS_QUERY}`;

/** Lightweight embedded map for contact card (opens full Maps via link as fallback). */
export const MAPS_EMBED_SRC = `https://maps.google.com/maps?q=${MAPS_QUERY}&z=18&hl=zh-HK&output=embed`;
export const HOURS = '12:00 – 02:00';
export const PRICES = { 60: 520, 90: 598, 120: 698 } as const;

const UPLOAD_IMAGE = /^\/uploads\/[A-Za-z0-9][A-Za-z0-9._-]{0,180}\.(?:jpg|png|webp|gif|avif)$/;
const SITE_IMAGE = /^\/[A-Za-z0-9][A-Za-z0-9._-]{0,80}\.(?:jpg|png|webp|gif|avif)$/;

/** Same-origin image paths, or https when content images are enabled. Other schemes are dropped. */
export function mediaUrl(url: string) {
  if (!url) return '';
  if (UPLOAD_IMAGE.test(url) || SITE_IMAGE.test(url)) return url;
  if (!SHOW_CONTENT_IMAGES || !url.startsWith('https://')) return '';
  try {
    const parsed = new URL(url);
    if (parsed.protocol !== 'https:' || parsed.username !== '' || parsed.password !== '' || !parsed.hostname) {
      return '';
    }
    return url;
  } catch {
    return '';
  }
}
