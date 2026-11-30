import { useTranslation } from 'react-i18next';
import { WhatsAppButton } from './WhatsAppButton';

const ROOMS = ['standard', 'deluxe', 'vip'] as const;

export function Rooms() {
  const { t } = useTranslation();

  return (
    <section id="rooms" className="relative py-28 md:py-40" aria-labelledby="rooms-heading">
      <div data-stage className="section-stage mx-auto max-w-3xl px-5 md:px-8">
        <header className="mb-12 text-center md:mb-16">
          <p data-reveal className="mb-4 text-[11px] uppercase tracking-[0.3em] text-bronze-400">
            {t('rooms.eyebrow')}
          </p>
          <h2
            id="rooms-heading"
            data-reveal
            className="font-display text-4xl text-cream md:text-5xl"
          >
            {t('rooms.title')}
          </h2>
          <p data-reveal className="mx-auto mt-5 max-w-xl text-base leading-relaxed text-cream-muted md:text-lg">
            {t('rooms.subtitle')}
          </p>
        </header>

        <ol className="divide-y divide-bronze-500/15 border-y border-bronze-500/15">
          {ROOMS.map((key, i) => {
            const name = t(`rooms.items.${key}.name`);
            const nameEn = t(`rooms.items.${key}.nameEn`);
            return (
              <li
                key={key}
                data-reveal
                className="grid grid-cols-[2.25rem_1fr] items-baseline gap-x-4 gap-y-2 py-8 md:grid-cols-12 md:gap-x-6 md:py-10"
              >
                <span className="font-display text-lg text-bronze-400/80 md:col-span-1">0{i + 1}</span>
                <h3 className="font-display text-2xl text-cream md:col-span-7 md:text-4xl">{name}</h3>
                {nameEn !== name && (
                  <p className="col-start-2 text-[11px] font-medium uppercase tracking-[0.28em] text-bronze-400/80 md:col-span-4 md:col-start-auto md:text-right">
                    {nameEn}
                  </p>
                )}
              </li>
            );
          })}
        </ol>

        <div data-reveal className="mt-12 text-center md:mt-16">
          <p className="mx-auto max-w-xl text-balance text-base leading-relaxed text-cream md:text-lg">
            {t('rooms.trialNotice')}
          </p>
          <div className="mt-8 flex justify-center">
            <WhatsAppButton message={t('rooms.waMessage')}>{t('rooms.cta')}</WhatsAppButton>
          </div>
        </div>
      </div>
    </section>
  );
}
