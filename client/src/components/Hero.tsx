import { useTranslation } from 'react-i18next';
import { motion } from 'framer-motion';
import { MagneticButton } from './MagneticButton';
import { images, mediaUrl } from '../lib/brand';
import { WEBSITE_BOOKING_ENABLED } from '../lib/featureFlags';
import { whatsAppUrl } from '../lib/whatsapp';

const ease = [0.22, 1, 0.36, 1] as const;
const stagger = 0.12;

const reveal = (delay: number) => ({
  initial: { opacity: 0, y: 20 },
  animate: { opacity: 1, y: 0 },
  transition: { duration: 0.85, delay, ease },
});

/** Local hero art; falls back to wordmark until `public/hero.jpg` is added. */
function resolveHeroSrc(): string {
  const configured = mediaUrl(images.hero);
  if (configured) return configured;
  return '/hero.jpg';
}

export function Hero() {
  const { t, i18n } = useTranslation();
  const ctaHref = WEBSITE_BOOKING_ENABLED ? '#booking' : whatsAppUrl(t('whatsapp.inquiryMessage'));
  const heroSrc = resolveHeroSrc();
  const splitTagline = i18n.exists('hero.taglineEmphasis');

  return (
    <section
      id="top"
      className="relative flex h-[calc(100svh-0px)] max-h-[920px] min-h-[620px] items-center overflow-hidden pt-[5.25rem] pb-10 md:pt-28 md:pb-12 lg:max-h-[min(100svh,900px)]"
    >
      <div data-stage className="section-stage absolute inset-0">
        <div className="absolute inset-0 bg-ember-950" />
        <div className="absolute inset-0 bg-[radial-gradient(ellipse_80%_60%_at_50%_42%,color-mix(in_srgb,var(--color-bronze-500)_17%,transparent),transparent_62%)]" />
        <div className="absolute inset-0 bg-[radial-gradient(ellipse_50%_45%_at_78%_55%,color-mix(in_srgb,var(--color-amber-glow)_10%,transparent),transparent_55%)]" />
        <div className="absolute inset-0 bg-gradient-to-b from-ember-900/30 via-transparent to-ember-950" />
        <div
          className="absolute inset-0 opacity-[0.05]"
          style={{
            backgroundImage:
              'url("data:image/svg+xml,%3Csvg viewBox=\'0 0 256 256\' xmlns=\'http://www.w3.org/2000/svg\'%3E%3Cfilter id=\'n\'%3E%3CfeTurbulence type=\'fractalNoise\' baseFrequency=\'0.9\' numOctaves=\'3\' stitchTiles=\'stitch\'/%3E%3C/filter%3E%3Crect width=\'100%25\' height=\'100%25\' filter=\'url(%23n)\'/%3E%3C/svg%3E")',
          }}
          aria-hidden
        />
      </div>

      <div
        className="pointer-events-none absolute inset-x-0 top-[5.25rem] z-10 h-px bg-gradient-to-r from-transparent via-bronze-400/35 to-transparent md:top-28"
        aria-hidden
      />

      <div className="relative z-10 mx-auto grid w-full max-w-7xl items-center gap-8 px-6 md:gap-10 md:px-8 lg:grid-cols-2 lg:gap-12">
        <div className="flex flex-col justify-center lg:max-w-xl">
          <motion.p
            className="text-[10px] font-medium uppercase tracking-[0.32em] text-bronze-400"
            {...reveal(0.1)}
          >
            {t('hero.eyebrow')}
          </motion.p>

          <motion.h1
            className="mt-4 font-display text-[1.75rem] leading-[1.28] tracking-[0.05em] text-cream sm:text-[2rem] md:mt-5 lg:text-[2.35rem] lg:leading-[1.22]"
            {...reveal(0.1 + stagger)}
          >
            <span className="mb-3 block text-[0.58em] font-medium tracking-[0.06em] text-bronze-300">
              {t('hero.seoHeading')}
            </span>
            {splitTagline ? (
              <>
                {t('hero.taglineLead')}
                <span className="text-candle">{t('hero.taglineEmphasis')}</span>
                {t('hero.taglineTail')}
              </>
            ) : (
              t('hero.tagline')
            )}
          </motion.h1>

          <motion.div
            className="mt-5 flex items-center gap-3 md:mt-6"
            {...reveal(0.1 + stagger * 2)}
          >
            <span className="h-px w-8 bg-bronze-400/45 sm:w-10" aria-hidden />
            <p className="text-[10px] uppercase tracking-[0.26em] text-cream-muted sm:text-[11px]">
              {t('hero.brandTc')}
            </p>
            <span className="h-px w-8 bg-bronze-400/45 sm:w-10" aria-hidden />
          </motion.div>

          <motion.div className="mt-6 md:mt-8" {...reveal(0.1 + stagger * 3)}>
            <MagneticButton
              href={ctaHref}
              target={WEBSITE_BOOKING_ENABLED ? undefined : '_blank'}
              rel={WEBSITE_BOOKING_ENABLED ? undefined : 'noopener noreferrer'}
              className="group inline-flex items-center gap-3 rounded-[4px] border border-bronze-400/50 bg-bronze-500/15 px-8 py-3.5 text-[11px] uppercase tracking-[0.26em] text-candle transition-all duration-500 hover:border-amber-glow hover:bg-bronze-500/90 hover:text-ember-950 hover:shadow-[0_0_24px_color-mix(in_srgb,var(--color-amber-glow)_18%,transparent)] md:px-9 md:py-4"
              data-cursor={t('hero.cta')}
            >
              <span className="h-1.5 w-1.5 rounded-full bg-amber-glow shadow-[0_0_10px_color-mix(in_srgb,var(--color-amber-glow)_75%,transparent)] transition-transform duration-500 group-hover:scale-110" />
              {t('hero.cta')}
            </MagneticButton>
          </motion.div>
        </div>

        <motion.div className="w-full lg:justify-self-end" {...reveal(0.1 + stagger * 2.2)}>
          <HeroVisual src={heroSrc} alt={t('hero.imageAlt', { defaultValue: 'One J Spa' })} />
        </motion.div>
      </div>

      <motion.div
        className="pointer-events-none absolute bottom-4 left-1/2 hidden -translate-x-1/2 flex-col items-center gap-1.5 lg:flex"
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ delay: 1.2, duration: 0.8 }}
      >
        <span className="text-[10px] uppercase tracking-[0.3em] text-ash">{t('hero.scroll')}</span>
        <span className="h-6 w-px bg-gradient-to-b from-bronze-400 to-transparent" />
      </motion.div>
    </section>
  );
}

function HeroVisual({ src, alt }: { src: string; alt: string }) {
  return (
    <div className="img-hover-luxe relative w-full rounded-md shadow-lantern ring-1 ring-bronze-400/30">
      <img
        src={src}
        alt={alt}
        className="warm-grade aspect-[4/5] max-h-[min(38vh,300px)] w-full object-cover object-center sm:max-h-[min(46vh,380px)] lg:max-h-[min(62vh,500px)] lg:min-h-[360px]"
        loading="eager"
        decoding="async"
        onError={(e) => {
          const img = e.currentTarget;
          if (img.dataset.fallback === '1') return;
          img.dataset.fallback = '1';
          img.src = '/logo.png';
        }}
      />
    </div>
  );
}