export const SITE_LANG_KEY = 'site_lang';

/** BCP 47–style codes used by i18next resources. */
export type SiteLang =
  | 'en'
  | 'zh-HK'
  | 'zh-CN'
  | 'ja'
  | 'ko'
  | 'th'
  | 'vi'
  | 'id'
  | 'ms';

export const SITE_LANGS: readonly SiteLang[] = [
  'en',
  'zh-HK',
  'zh-CN',
  'ja',
  'ko',
  'th',
  'vi',
  'id',
  'ms',
];

export function isSiteLang(value: string | null | undefined): value is SiteLang {
  return !!value && (SITE_LANGS as readonly string[]).includes(value);
}

export const QUICK_LANGUAGE_OPTIONS: readonly {
  code: SiteLang;
  label: string;
}[] = [
  { code: 'zh-HK', label: '繁體中文' },
  { code: 'zh-CN', label: '简体中文' },
  { code: 'en', label: 'English' },
];

export const DEFAULT_SITE_LANG: SiteLang = 'zh-HK';

export const MORE_LANGUAGE_OPTIONS: readonly {
  code: SiteLang;
  label: string;
}[] = [
  { code: 'ja', label: '日本語' },
  { code: 'ko', label: '한국어' },
  { code: 'th', label: 'ภาษาไทย' },
  { code: 'vi', label: 'Tiếng Việt' },
  { code: 'id', label: 'Bahasa Indonesia' },
  { code: 'ms', label: 'Bahasa Melayu' },
];

export const ALL_LANGUAGE_OPTIONS = [
  ...QUICK_LANGUAGE_OPTIONS,
  ...MORE_LANGUAGE_OPTIONS,
] as const;

export function languageLabel(code: SiteLang): string {
  return ALL_LANGUAGE_OPTIONS.find((o) => o.code === code)?.label ?? code;
}

export const HTML_LANG: Record<SiteLang, string> = {
  en: 'en',
  'zh-HK': 'zh-Hant',
  'zh-CN': 'zh-Hans',
  ja: 'ja',
  ko: 'ko',
  th: 'th',
  vi: 'vi',
  id: 'id',
  ms: 'ms',
};

export function isChineseLocale(lng: string): boolean {
  return lng === 'zh-HK' || lng === 'zh-CN' || lng.startsWith('zh');
}
