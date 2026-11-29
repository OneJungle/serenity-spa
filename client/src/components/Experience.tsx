import { useTranslation } from 'react-i18next';

const steps = ['arrival', 'tea', 'session', 'shower', 'rest'] as const;

export function Experience() {
  const { t } = useTranslation();

  return (
    <section id="experience" className="relative py-28 md:py-40">
      <div data-stage className="section-stage mx-auto max-w-3xl px-5 md:px-8">
        <div className="mb-16 max-w-xl">
          <p data-reveal className="mb-4 text-[11px] uppercase tracking-[0.3em] text-bronze-400">
            {t('experience.eyebrow')}
          </p>
          <h2 data-reveal className="font-display text-4xl text-cream md:text-6xl">{t('experience.title')}</h2>
          <p data-reveal className="mt-5 text-cream-muted md:text-lg">{t('experience.subtitle')}</p>
        </div>

        <ol className="relative space-y-12 md:space-y-16">
          <div className="absolute left-4 top-2 hidden h-[calc(100%-1rem)] w-px bg-gradient-to-b from-bronze-500/40 via-bronze-500/15 to-transparent md:block" />

          {steps.map((key, i) => (
            <li key={key} data-reveal className="exp-row relative pl-0 md:pl-12">
              <span className="font-display text-4xl text-bronze-500/40 md:text-5xl">0{i + 1}</span>
              <h3 className="mt-2 font-display text-2xl text-cream md:text-3xl">
                {t(`experience.steps.${key}.title`)}
              </h3>
              <p className="mt-3 max-w-md text-cream-muted">{t(`experience.steps.${key}.desc`)}</p>
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
}
