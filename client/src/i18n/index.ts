import i18n from 'i18next';
import { initReactI18next } from 'react-i18next';
import en from '../lang/en.json';
import zhHK from '../lang/zh-HK.json';
import zhCN from '../lang/zh-CN.json';
import ja from '../lang/ja.json';
import ko from '../lang/ko.json';
import th from '../lang/th.json';
import vi from '../lang/vi.json';
import id from '../lang/id.json';
import ms from '../lang/ms.json';
import { HTML_LANG, SITE_LANG_KEY, isSiteLang, type SiteLang } from './languages';

export type { SiteLang };
export {
  SITE_LANG_KEY,
  isSiteLang,
  QUICK_LANGUAGE_OPTIONS,
  MORE_LANGUAGE_OPTIONS,
  isChineseLocale,
} from './languages';
export {
  pickZhEn,
  pickLocalizedField,
  pickLocalizedMasterFields,
  pickBookingMasterName,
} from './localeHelpers';

function readStoredLang(): SiteLang | null {
  if (typeof window === 'undefined') return null;
  const stored = localStorage.getItem(SITE_LANG_KEY);
  return isSiteLang(stored) ? stored : null;
}

function readUrlLang(): SiteLang | null {
  if (typeof window === 'undefined') return null;
  const param = new URL(window.location.href).searchParams.get('lang');
  return isSiteLang(param) ? param : null;
}

function guessBrowserLang(): SiteLang {
  if (typeof navigator === 'undefined') return 'en';
  const nav = navigator.language;
  if (nav === 'zh-HK' || nav === 'zh-Hant-HK') return 'zh-HK';
  if (nav.startsWith('zh')) return 'zh-CN';
  if (nav.startsWith('ja')) return 'ja';
  if (nav.startsWith('ko')) return 'ko';
  if (nav.startsWith('th')) return 'th';
  if (nav.startsWith('vi')) return 'vi';
  if (nav.startsWith('id')) return 'id';
  if (nav.startsWith('ms')) return 'ms';
  return 'en';
}

function resolveInitialLang(): SiteLang {
  return readUrlLang() ?? readStoredLang() ?? guessBrowserLang();
}

function applyDocumentLang(lng: SiteLang) {
  document.documentElement.lang = HTML_LANG[lng];
  document.body.classList.toggle('tc', lng === 'zh-HK' || lng === 'zh-CN');
}

export function syncLangQueryParam(lng: SiteLang) {
  const url = new URL(window.location.href);
  url.searchParams.set('lang', lng);
  window.history.replaceState({}, '', url);
}

const INITIAL_LANG = typeof window !== 'undefined' ? resolveInitialLang() : 'en';

/** Resolves when i18next is fully initialized (required before changeLanguage). */
export const i18nReady = i18n.use(initReactI18next).init({
  resources: {
    en: { translation: en },
    'zh-HK': { translation: zhHK },
    'zh-CN': { translation: zhCN },
    ja: { translation: ja },
    ko: { translation: ko },
    th: { translation: th },
    vi: { translation: vi },
    id: { translation: id },
    ms: { translation: ms },
  },
  lng: INITIAL_LANG,
  fallbackLng: {
    'zh-HK': ['en'],
    'zh-CN': ['en'],
    ja: ['en'],
    ko: ['en'],
    th: ['en'],
    vi: ['en'],
    id: ['en'],
    ms: ['en'],
    default: ['en'],
  },
  supportedLngs: ['en', 'zh-HK', 'zh-CN', 'ja', 'ko', 'th', 'vi', 'id', 'ms'],
  // Must be false: when true, i18next v26 resolves zh-CN/zh-HK to "en" despite bundled resources.
  nonExplicitSupportedLngs: false,
  initAsync: false,
  interpolation: { escapeValue: false },
  react: {
    useSuspense: false,
    bindI18n: 'languageChanged',
    bindI18nStore: 'added removed',
  },
});

if (typeof document !== 'undefined') {
  applyDocumentLang(INITIAL_LANG);
  const fromUrl = readUrlLang();
  const stored = readStoredLang();
  // A shared ?lang= link can set this visit's language, but it is not a click.
  // Persist it only when a language was already chosen, so the first visit still stops on the picker.
  if (typeof window !== 'undefined' && fromUrl && stored) {
    localStorage.setItem(SITE_LANG_KEY, fromUrl);
  }
  if (fromUrl || stored) syncLangQueryParam(INITIAL_LANG);
}

export function getStoredSiteLang(): SiteLang | null {
  return readStoredLang();
}

/** Apply locale and remember choice in localStorage. */
export async function setLanguage(lng: SiteLang) {
  await i18nReady;
  applyDocumentLang(lng);
  syncLangQueryParam(lng);
  if (typeof window !== 'undefined') {
    localStorage.setItem(SITE_LANG_KEY, lng);
  }
  await i18n.changeLanguage(lng);
  if (import.meta.env.DEV && i18n.resolvedLanguage !== lng) {
    console.warn('[i18n] resolved language mismatch', { requested: lng, resolved: i18n.resolvedLanguage });
  }
}

export default i18n;
