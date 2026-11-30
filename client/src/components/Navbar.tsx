import { useEffect, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { motion, AnimatePresence } from 'framer-motion';
import { BrandLogo } from './BrandLogo';
import { LanguageSwitcher } from './LanguageSwitcher';
import { WEBSITE_BOOKING_ENABLED } from '../lib/featureFlags';
import { whatsAppUrl } from '../lib/whatsapp';

const homeLinks = [
  { href: '#philosophy', key: 'philosophy' },
  { href: '#services', key: 'services' },
  { href: '/masters', key: 'masters', route: true },
  { href: '#experience', key: 'experience' },
  { href: '#booking', key: 'book' },
  { href: '#recruit', key: 'recruit' },
  { href: '#trust', key: 'trust' },
  { href: '#faq', key: 'faq' },
] as const;

export function Navbar() {
  const { t } = useTranslation();
  const bookCtaHref = WEBSITE_BOOKING_ENABLED
    ? undefined
    : whatsAppUrl(t('whatsapp.inquiryMessage'));
  const location = useLocation();
  const onHome = location.pathname === '/';
  const [scrolled, setScrolled] = useState(false);
  const [open, setOpen] = useState(false);

  useEffect(() => {
    type LenisLike = {
      scroll: number;
      on: (event: string, cb: (e: { scroll: number }) => void) => void;
      off?: (event: string, cb: (e: { scroll: number }) => void) => void;
    };

    const update = (y: number) => setScrolled(y > 40);
    const onLenisScroll = (e: { scroll: number }) => update(e.scroll);
    const onWindowScroll = () => update(window.scrollY);

    let detachLenis: (() => void) | undefined;
    let poll = 0;

    const bindLenis = () => {
      const lenis = (window as unknown as { __lenis?: LenisLike }).__lenis;
      if (!lenis) return false;
      update(lenis.scroll);
      lenis.on('scroll', onLenisScroll);
      detachLenis = () => lenis.off?.('scroll', onLenisScroll);
      return true;
    };

    if (!bindLenis()) {
      onWindowScroll();
      window.addEventListener('scroll', onWindowScroll, { passive: true });
      poll = window.setInterval(() => {
        if (bindLenis()) {
          window.removeEventListener('scroll', onWindowScroll);
          window.clearInterval(poll);
        }
      }, 120);
    }

    return () => {
      window.clearInterval(poll);
      window.removeEventListener('scroll', onWindowScroll);
      detachLenis?.();
    };
  }, []);

  const resolveHref = (href: string, route?: boolean) => {
    if (route) return href;
    return onHome ? href : `/${href}`;
  };

  const bookHref = (fallback: string) =>
    WEBSITE_BOOKING_ENABLED ? resolveHref(fallback) : whatsAppUrl(t('whatsapp.inquiryMessage'));

  return (
    <header
      className={`site-header fixed inset-x-0 top-0 z-50 transform-gpu transition-[background-color,box-shadow,border-color] duration-500 ${
        scrolled || open
          ? 'border-b border-ember-800/50 bg-ember-950/95 shadow-wood-sm'
          : 'border-b border-bronze-400/20 bg-gradient-to-b from-ember-950 via-ember-950/88 to-ember-950/0 shadow-[inset_0_-1px_0_0_color-mix(in_srgb,var(--color-bronze-400)_14%,transparent)]'
      }`}
    >
      <nav className="mx-auto flex max-w-7xl items-center justify-between px-5 py-4 md:px-8 md:py-5">
        <Link
          to="/"
          className="group flex items-center"
          data-cursor={t('nav.book')}
          onClick={() => setOpen(false)}
          aria-label="One J Spa"
        >
          <BrandLogo size="sm" plate="dark" />
        </Link>

        <ul className="hidden items-center gap-6 xl:flex">
          {homeLinks.map((l) => (
            <li key={l.key}>
              {'route' in l && l.route ? (
                <Link
                  to={l.href}
                  className="text-[11px] uppercase tracking-[0.2em] text-cream-muted transition-colors duration-500 hover:text-candle"
                >
                  {t(`nav.${l.key}`)}
                </Link>
              ) : (
                <a
                  href={l.key === 'book' ? bookHref('#booking') : resolveHref(l.href)}
                  target={l.key === 'book' && bookCtaHref ? '_blank' : undefined}
                  rel={l.key === 'book' && bookCtaHref ? 'noopener noreferrer' : undefined}
                  className="text-[11px] uppercase tracking-[0.2em] text-cream-muted transition-colors duration-500 hover:text-candle"
                >
                  {t(`nav.${l.key}`)}
                </a>
              )}
            </li>
          ))}
        </ul>

        <div className="flex items-center gap-3 md:gap-4">
          <LanguageSwitcher />

          <a
            href={bookHref('#booking')}
            target={bookCtaHref ? '_blank' : undefined}
            rel={bookCtaHref ? 'noopener noreferrer' : undefined}
            className="hidden rounded-[4px] bg-bronze-500/90 px-4 py-2 text-[11px] uppercase tracking-[0.2em] text-ember-950 ring-1 ring-inset ring-candle/25 transition-all duration-500 hover:bg-amber-glow sm:inline-block"
            data-cursor={t('hero.cta')}
          >
            {t('nav.book')}
          </a>

          <button
            type="button"
            className="flex h-10 w-10 flex-col items-center justify-center gap-1.5 xl:hidden"
            aria-expanded={open}
            aria-label="Menu"
            onClick={() => setOpen((v) => !v)}
          >
            <span
              className={`h-px w-5 bg-cream transition-transform duration-500 ${open ? 'translate-y-[3.5px] rotate-45' : ''}`}
            />
            <span
              className={`h-px w-5 bg-cream transition-transform duration-500 ${open ? '-translate-y-[3.5px] -rotate-45' : ''}`}
            />
          </button>
        </div>
      </nav>

      <AnimatePresence>
        {open && (
          <motion.div
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: 'auto' }}
            exit={{ opacity: 0, height: 0 }}
            transition={{ duration: 0.45, ease: [0.22, 1, 0.36, 1] }}
            className="overflow-hidden border-t border-bronze-500/10 bg-ember-950/95 xl:hidden"
          >
            <ul className="flex flex-col gap-1 px-5 py-6">
              {homeLinks.map((l, i) => (
                <motion.li
                  key={l.key}
                  initial={{ opacity: 0, x: -12 }}
                  animate={{ opacity: 1, x: 0 }}
                  transition={{ delay: 0.05 * i, duration: 0.5 }}
                >
                  {'route' in l && l.route ? (
                    <Link
                      to={l.href}
                      className="block py-3 font-display text-2xl text-cream"
                      onClick={() => setOpen(false)}
                    >
                      {t(`nav.${l.key}`)}
                    </Link>
                  ) : (
                    <a
                      href={l.key === 'book' ? bookHref('#booking') : resolveHref(l.href)}
                      target={l.key === 'book' && bookCtaHref ? '_blank' : undefined}
                      rel={l.key === 'book' && bookCtaHref ? 'noopener noreferrer' : undefined}
                      className="block py-3 font-display text-2xl text-cream"
                      onClick={() => setOpen(false)}
                    >
                      {t(`nav.${l.key}`)}
                    </a>
                  )}
                </motion.li>
              ))}
            </ul>
          </motion.div>
        )}
      </AnimatePresence>
    </header>
  );
}
