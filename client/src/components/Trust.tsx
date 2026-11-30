import { useTranslation } from 'react-i18next';

const keys = ['location', 'rooms', 'therapists', 'confidentiality'] as const;

export function Trust() {
  const { t } = useTranslation();

  return (
    <section id="trust" className="relative py-28 md:py-40">
      <div data-stage className="section-stage relative">
        <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_center,color-mix(in_srgb,var(--color-bronze-500)_11%,transparent),transparent_65%)]" />

        <div className="relative mx-auto max-w-7xl px-5 md:px-8">
          <div className="mb-16 max-w-xl">
            <p data-reveal className="mb-4 text-[11px] uppercase tracking-[0.3em] text-bronze-400">
              {t('trust.eyebrow')}
            </p>
            <h2 data-reveal className="font-display text-4xl text-cream md:text-6xl">{t('trust.title')}</h2>
          </div>

          <ul className="grid gap-10 sm:grid-cols-2 lg:grid-cols-4 lg:gap-8">
            {keys.map((key, i) => (
              <li key={key} data-reveal className="border-t border-bronze-500/25 pt-6">
                <span className="text-[10px] tracking-[0.25em] text-bronze-400">0{i + 1}</span>
                <h3 className="mt-3 font-display text-2xl text-cream">
                  {t(`trust.items.${key}.title`)}
                </h3>
                <p className="mt-3 text-sm leading-relaxed text-ash">
                  {t(`trust.items.${key}.desc`)}
                </p>
              </li>
            ))}
          </ul>
        </div>
      </div>
    </section>
  );
}
