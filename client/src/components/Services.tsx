import { useTranslation } from 'react-i18next';
import { WEBSITE_BOOKING_ENABLED } from '../lib/featureFlags';
import { whatsAppUrl } from '../lib/whatsapp';

const items = [
  { key: 's60' as const, duration: 60 },
  { key: 's90' as const, duration: 90 },
];

export function Services() {
  const { t } = useTranslation();
  const bookHref = WEBSITE_BOOKING_ENABLED ? '#booking' : whatsAppUrl(t('whatsapp.inquiryMessage'));

  return (
    <section id="services" className="relative py-28 md:py-40">
      <div data-stage className="section-stage mx-auto max-w-7xl px-5 md:px-8">
        <div className="mb-16 max-w-xl md:mb-24" data-rise>
          <p className="mb-4 text-[11px] uppercase tracking-[0.3em] text-bronze-400">
            {t('services.eyebrow')}
          </p>
          <h2 className="font-display text-4xl text-cream md:text-6xl">{t('services.title')}</h2>
          <p className="mt-5 text-cream-muted md:text-lg">{t('services.subtitle')}</p>
        </div>

        <ul className="divide-y divide-bronze-500/15 border-y border-bronze-500/15">
          {items.map((item, i) => (
            <li key={item.key}>
              <a
                href={bookHref}
                target={WEBSITE_BOOKING_ENABLED ? undefined : '_blank'}
                rel={WEBSITE_BOOKING_ENABLED ? undefined : 'noopener noreferrer'}
                className="group grid grid-cols-1 items-center gap-4 py-10 transition-colors duration-500 md:grid-cols-12 md:gap-6 md:py-14"
                data-cursor={t('services.bookThis')}
                onClick={() => {
                  if (WEBSITE_BOOKING_ENABLED) {
                    sessionStorage.setItem('ember-pref-duration', String(item.duration));
                  }
                }}
              >
                <div className="md:col-span-1">
                  <span className="font-display text-lg text-bronze-400/70">0{i + 1}</span>
                </div>
                <div className="md:col-span-6">
                  <h3 className="font-display text-2xl text-cream transition-colors duration-500 group-hover:text-candle md:text-4xl">
                    {t(`services.items.${item.key}.name`)}
                  </h3>
                  <p className="mt-3 max-w-lg text-sm leading-relaxed text-ash md:text-base">
                    {t(`services.items.${item.key}.desc`)}
                  </p>
                </div>
                <div className="flex items-end justify-between md:col-span-5 md:flex-col md:items-end md:gap-2">
                  <span className="text-xs uppercase tracking-[0.2em] text-cream-muted">
                    {t(`services.items.${item.key}.duration`)}
                  </span>
                  <span className="font-display text-3xl text-bronze-300 md:text-4xl">
                    {t(`services.items.${item.key}.price`)}
                  </span>
                </div>
              </a>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
