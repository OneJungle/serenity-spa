import { useEffect, useRef, useState, type AnimationEvent, type MouseEvent } from 'react';
import { useTranslation } from 'react-i18next';
import { motion } from 'framer-motion';
import { MagneticButton } from './MagneticButton';
import { WEBSITE_BOOKING_ENABLED } from '../lib/featureFlags';
import { whatsAppUrl } from '../lib/whatsapp';

const ease = [0.22, 1, 0.36, 1] as const;
const stagger = 0.12;

const reveal = (delay: number) => ({
  initial: { opacity: 0, y: 20 },
  animate: { opacity: 1, y: 0 },
  transition: { duration: 0.85, delay, ease },
});

export function Hero() {
  const { t, i18n } = useTranslation();
  const ctaHref = WEBSITE_BOOKING_ENABLED ? '#booking' : whatsAppUrl(t('whatsapp.inquiryMessage'));
  const splitTagline = i18n.exists('hero.taglineEmphasis');

  return (
    <section
      id="top"
      className="relative flex items-center pt-32 pb-12 md:pt-36 md:pb-14 lg:min-h-[min(100svh,920px)] lg:pb-16"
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
        className="pointer-events-none absolute inset-x-0 top-[6.5rem] z-10 h-px bg-gradient-to-r from-transparent via-bronze-400/35 to-transparent md:top-[7.25rem]"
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
          <HeroVisual />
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

const RECEPTION_EASE = 'cubic-bezier(0.22, 1, 0.36, 1)';
const PARALLAX_MAX = 4;
const DESKTOP_POINTER = '(min-width: 1024px) and (hover: hover) and (pointer: fine)';

/** Survives a language remount so the settle does not play a second time. */
let receptionIntroDone = false;

function prefersReducedMotion() {
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

function HeroVisual() {
  const frameRef = useRef<HTMLDivElement>(null);
  const inView = useRef(true);
  const raf = useRef(0);
  const [reduced, setReduced] = useState(prefersReducedMotion);
  const [desktop, setDesktop] = useState(() => window.matchMedia(DESKTOP_POINTER).matches);
  const [intro, setIntro] = useState(() => !prefersReducedMotion() && !receptionIntroDone);
  const [shift, setShift] = useState({ x: 0, y: 0 });

  useEffect(() => {
    const reduceMq = window.matchMedia('(prefers-reduced-motion: reduce)');
    const desktopMq = window.matchMedia(DESKTOP_POINTER);
    const sync = () => {
      setReduced(reduceMq.matches);
      setDesktop(desktopMq.matches);
    };
    sync();
    reduceMq.addEventListener('change', sync);
    desktopMq.addEventListener('change', sync);
    return () => {
      reduceMq.removeEventListener('change', sync);
      desktopMq.removeEventListener('change', sync);
      cancelAnimationFrame(raf.current);
    };
  }, []);

  useEffect(() => {
    const node = frameRef.current;
    if (!node) return;
    const observer = new IntersectionObserver(([entry]) => {
      inView.current = entry.isIntersecting;
      if (!entry.isIntersecting) setShift({ x: 0, y: 0 });
    });
    observer.observe(node);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    if (reduced || !desktop) setShift({ x: 0, y: 0 });
  }, [reduced, desktop]);

  const finishIntro = (event: AnimationEvent<HTMLDivElement>) => {
    if (event.animationName !== 'reception-settle') return;
    receptionIntroDone = true;
    setIntro(false);
  };

  const onMove = (event: MouseEvent<HTMLDivElement>) => {
    if (reduced || !desktop || intro || !inView.current) return;
    const rect = event.currentTarget.getBoundingClientRect();
    const nx = (event.clientX - rect.left) / rect.width - 0.5;
    const ny = (event.clientY - rect.top) / rect.height - 0.5;
    const x = Math.max(-PARALLAX_MAX, Math.min(PARALLAX_MAX, nx * PARALLAX_MAX * 2));
    const y = Math.max(-PARALLAX_MAX, Math.min(PARALLAX_MAX, ny * PARALLAX_MAX * 2));
    cancelAnimationFrame(raf.current);
    raf.current = requestAnimationFrame(() => {
      if (!inView.current) return;
      setShift({ x, y });
    });
  };

  const allowParallax = desktop && !reduced && !intro;

  return (
    <div className="w-full p-[3%]">
      <div
        ref={frameRef}
        className="reception-parallax"
        style={{ transform: `translate3d(${shift.x}px, ${shift.y}px, 0)`, transitionTimingFunction: RECEPTION_EASE }}
        onMouseMove={allowParallax ? onMove : undefined}
        onMouseLeave={allowParallax ? () => setShift({ x: 0, y: 0 }) : undefined}
      >
        <div
          className={`relative overflow-hidden rounded-md ring-1 ring-bronze-400/30 ${intro ? 'reception-intro' : ''}`}
          onAnimationEnd={finishIntro}
        >
          <img
            src="/images/j-one-spa-reception.jpg"
            alt="J-one Spa 日式接待處"
            width={1536}
            height={1280}
            className="block h-auto w-full"
            decoding="async"
            fetchPriority="high"
          />
          <div className="reception-vignette pointer-events-none absolute inset-0" aria-hidden />
        </div>
      </div>
    </div>
  );
}