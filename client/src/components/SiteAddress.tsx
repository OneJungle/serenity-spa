import { ExternalLink, MapPin, TrainFront } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { MAPS_EMBED_SRC, MAPS_LINK } from '../lib/brand';

type Props = {
  className?: string;
  showMap?: boolean;
};

export function SiteAddress({ className = '', showMap = true }: Props) {
  const { t } = useTranslation();

  return (
    <section
      id="visit"
      className={`w-full scroll-mt-24 py-6 md:py-10 ${className}`}
      aria-labelledby="visit-us-heading"
    >
      <div className="mx-auto flex w-full max-w-[920px] flex-col gap-6 lg:flex-row lg:items-stretch lg:gap-8">
        <article
          data-reveal
          className="mx-auto w-full max-w-[540px] rounded-[18px] border border-bronze-500/20 bg-ember-900 px-6 py-8 text-cream shadow-[0_12px_40px_rgba(0,0,0,0.35)] sm:px-9 sm:py-10 lg:mx-0 lg:max-w-[min(100%,560px)] lg:flex-1"
        >
          <div className="flex flex-col items-center text-center">
            <MapPin className="h-8 w-8 text-bronze-400" strokeWidth={1.65} aria-hidden />

            <h2
              id="visit-us-heading"
              className="mt-5 font-display text-[1.65rem] leading-tight tracking-[0.02em] text-candle sm:text-[1.75rem]"
            >
              {t('footer.addressCardTitle')}
            </h2>

            <div className="mt-5 w-full space-y-2 text-[0.95rem] leading-[1.65] text-cream-muted sm:text-base">
              <p className="font-sans tracking-wide">{t('footer.addressLine1')}</p>
              <p className="font-sans text-[1.12rem] font-medium tracking-wide text-cream sm:text-[1.2rem]">
                {t('footer.addressLine2')}
              </p>
            </div>

            <p className="mt-5 flex flex-wrap items-center justify-center gap-x-2 gap-y-1 text-xs leading-relaxed text-ash sm:text-[13px]">
              <TrainFront className="h-4 w-4 shrink-0 text-bronze-400" strokeWidth={1.75} aria-hidden />
              <span>{t('footer.mtrHint')}</span>
            </p>

            <a
              href={MAPS_LINK}
              target="_blank"
              rel="noopener noreferrer"
              className="group mt-8 inline-flex items-center justify-center gap-2 rounded-full bg-bronze-500/90 px-7 py-3.5 text-[11px] font-medium uppercase tracking-[0.18em] text-ember-950 shadow-[0_8px_24px_rgba(0,0,0,0.25)] transition-all duration-500 ease-out hover:bg-amber-glow"
            >
              <ExternalLink
                className="h-3.5 w-3.5 transition-transform duration-300 group-hover:translate-x-0.5"
                strokeWidth={1.75}
                aria-hidden
              />
              {t('footer.mapOpen')}
            </a>
          </div>
        </article>

        {showMap && (
          <div
            data-reveal
            className="map-embed-dark relative mx-auto aspect-[4/3] w-full max-w-[540px] min-h-[220px] overflow-hidden rounded-[18px] border border-bronze-500/20 bg-ember-950 shadow-[0_12px_40px_rgba(0,0,0,0.35)] lg:mx-0 lg:aspect-auto lg:min-h-[320px] lg:max-w-none lg:flex-1"
          >
            <iframe
              title={t('footer.mapOpen')}
              src={MAPS_EMBED_SRC}
              className="absolute inset-0 h-full w-full rounded-[18px] border-0"
              loading="lazy"
              referrerPolicy="no-referrer-when-downgrade"
              allowFullScreen
            />
            <div
              className="pointer-events-none absolute inset-0 rounded-[18px] bg-ember-950/20"
              aria-hidden
            />
          </div>
        )}
      </div>
    </section>
  );
}