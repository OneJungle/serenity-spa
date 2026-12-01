import { useEffect, useState } from 'react';
import { MessageCircle } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { whatsAppUrl } from '../lib/whatsapp';

export function StickyBookCta() {
  const { t } = useTranslation();
  const [show, setShow] = useState(false);
  const href = whatsAppUrl(t('whatsapp.bookingMessage', { defaultValue: '你好，我想預約' }));

  useEffect(() => {
    const hero = document.getElementById('top');
    if (!hero) {
      setShow(false);
      return;
    }

    const observer = new IntersectionObserver(
      ([entry]) => setShow(!entry.isIntersecting),
      { root: null, threshold: 0.05, rootMargin: '-10% 0px 0px 0px' },
    );
    observer.observe(hero);
    return () => observer.disconnect();
  }, []);

  return (
    <>
      <a
        href={href}
        target="_blank"
        rel="noopener noreferrer"
        aria-hidden={!show}
        // While hidden (transparent, off-screen) it must not take keyboard focus: it is the first link in the DOM.
        inert={!show || undefined}
        className={`fixed z-[65] hidden items-center gap-2 rounded-[4px] bg-bronze-500/95 px-6 py-3.5 text-[11px] font-medium uppercase tracking-[0.22em] text-ember-950 shadow-wood ring-1 ring-inset ring-candle/25 transition-all duration-500 ease-out hover:bg-amber-glow md:bottom-24 md:right-8 md:inline-flex ${
          show ? 'pointer-events-auto translate-y-0 opacity-100' : 'pointer-events-none translate-y-3 opacity-0'
        }`}
      >
        <MessageCircle className="h-4 w-4" strokeWidth={1.75} aria-hidden />
        {t('hero.cta', { defaultValue: '立即預約' })}
      </a>

      <div
        className={`fixed inset-x-0 bottom-0 z-[65] border-t border-bronze-500/20 bg-ember-950 px-4 pb-[max(0.75rem,env(safe-area-inset-bottom))] pt-3 transition-all duration-500 ease-out md:hidden ${
          show ? 'pointer-events-auto translate-y-0 opacity-100' : 'pointer-events-none translate-y-full opacity-0'
        }`}
        aria-hidden={!show}
        inert={!show || undefined}
      >
        <a
          href={href}
          target="_blank"
          rel="noopener noreferrer"
          className="flex w-full items-center justify-center gap-2 rounded-[4px] bg-bronze-500/95 py-3.5 text-[11px] font-medium uppercase tracking-[0.22em] text-ember-950 ring-1 ring-inset ring-candle/25 transition-colors duration-300 hover:bg-amber-glow"
        >
          <MessageCircle className="h-4 w-4" strokeWidth={1.75} aria-hidden />
          {t('hero.cta', { defaultValue: '立即預約' })}
        </a>
      </div>
    </>
  );
}