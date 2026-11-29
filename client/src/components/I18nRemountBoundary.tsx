import { useEffect, useState, type ReactNode } from 'react';
import i18n from '../i18n';

/**
 * Remounts children when the active locale changes so all copy refreshes reliably
 * (works around edge cases with async i18n init + react-i18next subscriptions).
 */
export function I18nRemountBoundary({ children }: { children: ReactNode }) {
  const [lang, setLang] = useState(() => i18n.resolvedLanguage || i18n.language);

  useEffect(() => {
    const onChanged = (lng: string) => setLang(lng);
    i18n.on('languageChanged', onChanged);
    return () => {
      i18n.off('languageChanged', onChanged);
    };
  }, []);

  return <div key={lang}>{children}</div>;
}
