import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { fetchMasters, type MasterBundle } from '../lib/api';
import { pickLocalizedField, pickZhEn } from '../i18n/localeHelpers';
import { WEBSITE_MASTERS_FULL_ENABLED } from '../lib/featureFlags';
import { WhatsAppButton } from './WhatsAppButton';

export function MastersTeaser() {
  const { t, i18n } = useTranslation();
  const [masters, setMasters] = useState<MasterBundle[]>([]);

  useEffect(() => {
    if (!WEBSITE_MASTERS_FULL_ENABLED) return;
    fetchMasters()
      .then((d) => setMasters(d.masters.slice(0, 3)))
      .catch(() => setMasters([]));
  }, []);

  if (!WEBSITE_MASTERS_FULL_ENABLED) {
    return (
      <section id="masters-teaser" className="relative py-28 md:py-40">
        <div data-stage className="section-stage mx-auto max-w-xl px-5 text-center md:px-8">
          <p data-reveal className="mb-4 text-[11px] uppercase tracking-[0.3em] text-bronze-400">
            {t('masters.eyebrow')}
          </p>
          <h2 data-reveal className="font-display text-4xl text-cream md:text-6xl">{t('masters.title')}</h2>
          <p data-reveal className="mt-6 text-cream-muted md:text-lg">{t('masters.comingSoonBody')}</p>
          <p data-reveal className="mt-3 text-sm text-ash">{t('masters.comingSoonHint')}</p>
          <div data-reveal className="mt-10 flex justify-center">
            <WhatsAppButton />
          </div>
        </div>
      </section>
    );
  }

  if (masters.length === 0) return null;

  return (
    <section id="masters-teaser" className="relative py-28 md:py-40">
      <div data-stage className="section-stage mx-auto max-w-7xl px-5 md:px-8">
        <div className="mb-14 flex flex-col items-start justify-between gap-6 md:flex-row md:items-end">
          <div>
            <p data-reveal className="mb-4 text-[11px] uppercase tracking-[0.3em] text-bronze-400">
              {t('masters.eyebrow')}
            </p>
            <h2 data-reveal className="font-display text-4xl text-cream md:text-6xl">{t('masters.title')}</h2>
            <p data-reveal className="mt-5 max-w-md text-cream-muted">{t('masters.subtitle')}</p>
          </div>
          <Link
            to="/masters"
            className="text-xs uppercase tracking-[0.22em] text-bronze-300 hover:text-candle"
            data-cursor={t('masters.viewAll')}
          >
            {t('masters.viewAll')} →
          </Link>
        </div>

        <ul className="grid gap-6 sm:grid-cols-3">
          {masters.map((item) => {
            const m = item.master;
            return (
              <li key={m.id} data-reveal className="border-t border-bronze-500/20 pt-6">
                <Link to="/masters" className="group block" data-cursor={t('masters.viewAll')}>
                  <p className="font-display text-2xl text-cream transition-colors group-hover:text-candle">
                    {pickLocalizedField(m, i18n.language)}
                  </p>
                  <p className="mt-1 text-xs tracking-[0.15em] text-ash">
                    {pickZhEn(m.title_zh, m.title_en, i18n.language)}
                  </p>
                </Link>
              </li>
            );
          })}
        </ul>
      </div>
    </section>
  );
}