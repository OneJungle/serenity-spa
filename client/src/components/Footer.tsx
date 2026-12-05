import { Clock, MapPin, MessageCircle } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Link, useLocation } from 'react-router-dom';
import { whatsAppUrl } from '../lib/whatsapp';
import { WEBSITE_BOOKING_ENABLED } from '../lib/featureFlags';
import { BrandLogo } from './BrandLogo';
import { SiteAddress } from './SiteAddress';
import { ContactPhone } from './ContactPhone';

const iconShellClass =
  'mt-0.5 flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-bronze-500/30 bg-bronze-500/10 text-bronze-400';

const INSTAGRAM_URL = 'https://www.instagram.com/j_one_spa/';

const quickNav = [
  { href: '#philosophy', key: 'philosophy' },
  { href: '#services', key: 'services' },
  { href: '/masters', key: 'masters', route: true },
  { href: '#experience', key: 'experience' },
  { href: '#booking', key: 'book' },
  { href: '#recruit', key: 'recruit' },
  { href: '#trust', key: 'trust' },
  { href: '#faq', key: 'faq' },
] as const;

function InstagramIcon({ className }: { className?: string }) {
  return (
    <svg
      className={className}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.75"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden
    >
      <rect x="2" y="2" width="20" height="20" rx="5" ry="5" />
      <path d="M16 11.37A4 4 0 1 1 12.63 8 4 4 0 0 1 16 11.37z" />
      <line x1="17.5" y1="6.5" x2="17.51" y2="6.5" />
    </svg>
  );
}

export function Footer() {
  const { t } = useTranslation();
  const location = useLocation();
  const onHome = location.pathname === '/';
  const waHref = whatsAppUrl(t('whatsapp.inquiryMessage'));
  const resolveHref = (href: string) => (onHome ? href : `/${href}`);

  return (
    <footer className="relative border-t border-bronze-500/15 bg-gradient-to-b from-ember-950 via-ember-950 to-ember-900/90 pb-12 pt-16 md:pt-20">
      <div className="mx-auto max-w-7xl px-5 md:px-8">
        <SiteAddress className="border-b border-bronze-500/10 pb-12 md:pb-16" />

        <div className="mt-12 grid gap-12 md:grid-cols-2 lg:grid-cols-3 lg:gap-10">
          <div data-reveal className="text-left">
            <BrandLogo size="md" plate="dark" />
            <p className="mt-5 max-w-xs font-display text-lg leading-relaxed text-cream md:text-xl">
              {t('footer.brandStatement', { defaultValue: t('hero.tagline') })}
            </p>
            <p className="mt-3 max-w-xs text-sm leading-relaxed text-ash">{t('footer.tagline')}</p>
          </div>

          <nav data-reveal aria-label={t('footer.quickLinks', { defaultValue: '快速連結' })} className="text-left">
            <p className="text-[10px] font-medium uppercase tracking-[0.28em] text-bronze-400">
              {t('footer.quickLinks', { defaultValue: '快速連結' })}
            </p>
            <ul className="mt-5 space-y-3">
              {quickNav.map((link) => {
                const label = t(`nav.${link.key}`);
                const className =
                  'inline-flex items-center gap-2 font-display text-base text-cream-muted transition-colors duration-300 hover:text-candle';
                const mark = <span className="h-px w-4 bg-bronze-500/40" aria-hidden />;
                if ('route' in link && link.route) {
                  return (
                    <li key={link.key}>
                      <Link to={link.href} className={className}>
                        {mark}
                        {label}
                      </Link>
                    </li>
                  );
                }
                const external = link.key === 'book' && !WEBSITE_BOOKING_ENABLED;
                const href =
                  link.key === 'book' && !WEBSITE_BOOKING_ENABLED
                    ? waHref
                    : resolveHref(link.href);
                return (
                  <li key={link.key}>
                    <a
                      href={href}
                      target={external ? '_blank' : undefined}
                      rel={external ? 'noopener noreferrer' : undefined}
                      className={className}
                    >
                      {mark}
                      {label}
                    </a>
                  </li>
                );
              })}
            </ul>
          </nav>

          <h2 className="sr-only">{t('footer.contactHeading', { defaultValue: '聯絡我們' })}</h2>
          <ul data-reveal className="space-y-6 text-left md:col-span-2 lg:col-span-1">
            <li className="flex items-start gap-3">
              <span className={iconShellClass}>
                <MapPin className="h-4 w-4" strokeWidth={1.75} aria-hidden />
              </span>
              <span className="min-w-0 flex-1 pt-0.5">
                <span className="block text-[10px] uppercase tracking-[0.22em] text-bronze-400">
                  {t('footer.addressCardTitle')}
                </span>
                <span className="mt-1 block text-sm leading-relaxed text-cream md:text-base">
                  {t('footer.addressLine1')}
                  <br />
                  {t('footer.addressLine2')}
                </span>
              </span>
            </li>
            <li className="flex items-start gap-3">
              <span className={iconShellClass}>
                <Clock className="h-4 w-4" strokeWidth={1.75} aria-hidden />
              </span>
              <span className="min-w-0 flex-1 pt-0.5">
                <span className="block text-[10px] uppercase tracking-[0.22em] text-bronze-400">
                  {t('footer.hoursLabel', { defaultValue: '營業時間' })}
                </span>
                <span className="mt-1 block font-display text-base leading-relaxed text-cream md:text-lg">
                  {t('footer.hours')}
                </span>
              </span>
            </li>
            <li>
              <a
                href={waHref}
                target="_blank"
                rel="noopener noreferrer"
                className="group flex items-start gap-3 transition-colors hover:text-candle"
              >
                <span className={iconShellClass}>
                  <MessageCircle className="h-4 w-4" strokeWidth={1.75} aria-hidden />
                </span>
                <span className="min-w-0 flex-1 pt-0.5">
                  <span className="block text-[10px] uppercase tracking-[0.22em] text-bronze-400">
                    {t('footer.whatsapp')}
                  </span>
                  <span className="mt-1 block font-display text-base text-cream group-hover:text-candle md:text-lg">
                    WhatsApp
                  </span>
                </span>
              </a>
            </li>
            <li>
              <a
                href={INSTAGRAM_URL}
                target="_blank"
                rel="noopener noreferrer"
                aria-label="J ONE SPA Instagram"
                className="group flex items-start gap-3 transition-colors hover:text-candle"
              >
                <span className={iconShellClass}>
                  <InstagramIcon className="h-4 w-4" />
                </span>
                <span className="min-w-0 flex-1 pt-0.5">
                  <span className="mt-1 block font-display text-base text-cream group-hover:text-candle md:text-lg">
                    Instagram
                  </span>
                </span>
              </a>
            </li>
            <li>
              <ContactPhone iconTheme="bronze" className="w-full" />
            </li>
          </ul>
        </div>

        <div className="mt-16 border-t border-bronze-500/10 pt-8 text-center text-[11px] tracking-wide text-ash/55">
          <p>{t('footer.rights')}</p>
        </div>
      </div>
    </footer>
  );
}