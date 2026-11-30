import { Clock, MessageCircle } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { isChineseLocale } from '../i18n/languages';
import { whatsAppUrl } from '../lib/whatsapp';

const PLANS = [
  { key: 'delight' as const, minutes: 60, price: 520, popular: false, mobileOrder: 'order-2 md:order-1' },
  { key: 'indulgence' as const, minutes: 90, price: 598, popular: true, mobileOrder: 'order-1 md:order-2' },
  { key: 'pinnacle' as const, minutes: 120, price: 698, popular: false, mobileOrder: 'order-3 md:order-3' },
];

export function Pricing() {
  const { t, i18n } = useTranslation();

  return (
    <section id="services" className="relative py-28 md:py-40" aria-labelledby="pricing-heading">
      <div data-stage className="section-stage mx-auto max-w-[1100px] px-5 md:px-8">
        <header className="mb-12 text-center md:mb-16">
          <p data-reveal className="mb-4 text-[11px] uppercase tracking-[0.3em] text-bronze-400">
            {t('pricing.eyebrow')}
          </p>
          <h2
            id="pricing-heading"
            data-reveal
            className="font-display text-4xl text-cream md:text-5xl"
          >
            {t('pricing.title')}
          </h2>
          <p data-reveal className="mx-auto mt-5 max-w-xl text-base leading-relaxed text-cream-muted md:text-lg">
            {t('pricing.subtitle')}
          </p>
          <p data-reveal className="mt-6 flex items-center justify-center gap-3">
            <span className="hidden h-px w-10 shrink-0 bg-bronze-400/45 sm:block" aria-hidden />
            <span className="text-balance text-center text-[11px] uppercase tracking-[0.24em] text-amber-glow">
              {t('pricing.trialOffer')}
            </span>
            <span className="hidden h-px w-10 shrink-0 bg-bronze-400/45 sm:block" aria-hidden />
          </p>
        </header>

        <ul className="grid grid-cols-1 gap-6 md:grid-cols-3 md:items-stretch md:gap-7">
          {PLANS.map((plan) => (
            <li key={plan.key} data-reveal className={`flex ${plan.mobileOrder}`}>
              <PricingCard
                planKey={plan.key}
                minutes={plan.minutes}
                price={plan.price}
                popular={plan.popular}
                lng={i18n.language}
                t={t}
              />
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}

function PricingCard({
  planKey,
  minutes,
  price,
  popular,
  lng,
  t,
}: {
  planKey: (typeof PLANS)[number]['key'];
  minutes: number;
  price: number;
  popular: boolean;
  lng: string;
  t: (key: string) => string;
}) {
  const waMessage = t(`pricing.items.${planKey}.waMessage`);
  const href = whatsAppUrl(waMessage);

  return (
    <article
      className={`relative flex w-full flex-col rounded-md border px-6 py-8 transition-all duration-500 ease-out sm:px-7 sm:py-9 ${
        popular
          ? 'z-[1] border-bronze-400/60 bg-ember-900 shadow-wood hover:-translate-y-1 md:scale-[1.05] md:border-2 md:ring-1 md:ring-bronze-400/20'
          : 'border-bronze-500/20 bg-ember-900 shadow-wood-sm hover:-translate-y-1 hover:border-bronze-400/45'
      }`}
    >
      {popular && (
        <span className="absolute -top-3 left-1/2 -translate-x-1/2 rounded-[4px] bg-bronze-500 px-4 py-1 text-[10px] font-medium uppercase tracking-[0.2em] text-ember-950">
          {t('pricing.mostPopular')}
        </span>
      )}

      <CardTitles planKey={planKey} lng={lng} t={t} />

      <div className="mt-6 flex items-start gap-0.5">
        <span className="mt-2 font-sans text-lg font-medium text-bronze-400">$</span>
        <span className="font-display text-5xl leading-none tracking-tight text-bronze-300">{price}</span>
      </div>

      <p className="mt-4 inline-flex items-center gap-2 text-sm text-cream-muted">
        <Clock className="h-4 w-4 shrink-0 text-bronze-400" strokeWidth={1.75} aria-hidden />
        <span>
          {minutes} {t('pricing.minutesUnit')}
        </span>
      </p>

      <p className="mt-4 flex-1 text-sm leading-[1.65] text-ash md:text-[0.95rem]">
        {t(`pricing.items.${planKey}.desc`)}
      </p>

      <a
        href={href}
        target="_blank"
        rel="noopener noreferrer"
        className="group mt-8 inline-flex w-full items-center justify-center gap-2 rounded-[4px] bg-bronze-500/90 px-5 py-3.5 text-[11px] font-medium uppercase tracking-[0.2em] text-ember-950 ring-1 ring-inset ring-candle/25 transition-all duration-500 hover:bg-amber-glow"
      >
        <MessageCircle className="h-4 w-4 transition-transform duration-300 group-hover:scale-110" strokeWidth={1.75} aria-hidden />
        {t('pricing.bookCta')}
      </a>
    </article>
  );
}

function CardTitles({
  planKey,
  lng,
  t,
}: {
  planKey: string;
  lng: string;
  t: (key: string) => string;
}) {
  const title = isChineseLocale(lng)
    ? t(`pricing.items.${planKey}.nameZh`)
    : t(`pricing.items.${planKey}.name`);

  return (
    <div className="text-center md:text-left">
      <h3 className="font-display text-[1.45rem] leading-tight text-cream md:text-[1.55rem]">
        {title}
      </h3>
      <p className="mt-2 text-[11px] font-medium uppercase tracking-[0.28em] text-bronze-400/80">
        {t(`pricing.items.${planKey}.nameEn`)}
      </p>
    </div>
  );
}