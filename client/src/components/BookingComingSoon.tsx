import { useTranslation } from 'react-i18next';
import { WhatsAppButton } from './WhatsAppButton';

export function BookingComingSoon() {
  const { t } = useTranslation();

  return (
    <section id="booking" className="relative scroll-mt-24 py-28 md:py-40">
      <div data-stage className="section-stage mx-auto max-w-xl px-5 text-center md:px-8">
        <p className="mb-4 text-[11px] uppercase tracking-[0.3em] text-bronze-400">
          {t('booking.eyebrow')}
        </p>
        <h2 className="font-display text-4xl text-cream md:text-5xl">{t('booking.title')}</h2>
        <p className="mt-8 text-lg leading-relaxed text-cream-muted md:text-xl">
          {t('booking.comingSoonBody')}
        </p>
        <p className="mt-4 text-sm text-ash">{t('booking.comingSoonHint')}</p>
        <div className="mt-10 flex justify-center">
          <WhatsAppButton />
        </div>
      </div>
    </section>
  );
}