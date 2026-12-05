import { useEffect } from 'react';
import { useLocation } from 'react-router-dom';
import { useTranslation } from 'react-i18next';

const SITE = 'https://www.onejuglespa.com';
const HOME_TITLE = 'J-one Spa | Men’s Spa in Causeway Bay';

function upsertMeta(attribute: 'name' | 'property', key: string, content: string) {
  let el = document.head.querySelector<HTMLMetaElement>(`meta[${attribute}="${key}"]`);
  if (!el) {
    el = document.createElement('meta');
    el.setAttribute(attribute, key);
    document.head.appendChild(el);
  }
  el.setAttribute('content', content);
}

function upsertLink(rel: string, href: string) {
  let el = document.head.querySelector<HTMLLinkElement>(`link[rel="${rel}"]`);
  if (!el) {
    el = document.createElement('link');
    el.rel = rel;
    document.head.appendChild(el);
  }
  el.href = href;
}

function removeMeta(attribute: 'name' | 'property', key: string) {
  document.head.querySelector(`meta[${attribute}="${key}"]`)?.remove();
}

export function Seo() {
  const { t, i18n } = useTranslation();
  const { pathname } = useLocation();
  const path = pathname === '/' ? '/' : pathname.replace(/\/$/, '');
  const isMasters = path === '/masters';
  const canonical = `${SITE}${path === '/' ? '/' : path}`;

  useEffect(() => {
    const title = isMasters ? t('seo.mastersTitle') : path === '/' ? HOME_TITLE : t('seo.title');
    document.title = title;
    upsertMeta('name', 'keywords', t('seo.keywords'));
    upsertMeta('property', 'og:title', title);
    upsertMeta('name', 'twitter:title', title);
    if (path === '/') {
      removeMeta('name', 'description');
      removeMeta('property', 'og:description');
      removeMeta('name', 'twitter:description');
    } else {
      const description = isMasters ? t('seo.mastersDescription') : t('seo.description');
      upsertMeta('name', 'description', description);
      upsertMeta('property', 'og:description', description);
      removeMeta('name', 'twitter:description');
    }
    upsertMeta('property', 'og:url', canonical);
    upsertMeta('property', 'og:image', `${SITE}/logo.png`);
    upsertMeta('property', 'og:type', 'website');
    upsertMeta('property', 'og:locale', i18n.language === 'zh-CN' ? 'zh_CN' : i18n.language === 'zh-HK' ? 'zh_HK' : i18n.language);
    upsertLink('canonical', canonical);
  }, [i18n.language, isMasters, canonical, path, t]);

  return null;
}
