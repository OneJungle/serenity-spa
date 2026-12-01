import { useEffect, useRef, useState, type ReactNode } from 'react';
import { Copy, MessageCircle, Phone } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { PHONE_DISPLAY } from '../lib/brand';
import { whatsAppUrl } from '../lib/whatsapp';

const TEL_HREF = `tel:+852${PHONE_DISPLAY.replace(/\s/g, '')}`;
const DIGITS = `+852 ${PHONE_DISPLAY}`;

type Props = {
  className?: string;
  iconTheme?: 'sage' | 'bronze';
};

const shellClass = {
  sage: 'border-spa-sage/30 bg-spa-sage/10 text-spa-sage',
  bronze: 'border-bronze-500/30 bg-bronze-500/10 text-bronze-400',
} as const;

export function ContactPhone({ className = '', iconTheme = 'sage' }: Props) {
  const { t } = useTranslation();
  const [menuOpen, setMenuOpen] = useState(false);
  const [copied, setCopied] = useState(false);
  const triggerRef = useRef<HTMLButtonElement>(null);

  // Escape closes the open menu and hands focus back to the phone button.
  useEffect(() => {
    if (!menuOpen) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return;
      setMenuOpen(false);
      triggerRef.current?.focus();
    };
    document.addEventListener('keydown', onKeyDown);
    return () => document.removeEventListener('keydown', onKeyDown);
  }, [menuOpen]);

  const coarse =
    typeof window !== 'undefined' && window.matchMedia('(pointer: coarse)').matches;

  const copyNumber = async () => {
    try {
      await navigator.clipboard.writeText(DIGITS);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      /* ignore */
    }
    setMenuOpen(false);
  };

  if (coarse) {
    return (
      <a
        href={TEL_HREF}
        className={`group flex items-start gap-3 rounded-md transition-colors hover:text-candle ${className}`}
      >
        <IconShell theme={iconTheme}>
          <Phone className="h-4 w-4" strokeWidth={1.75} />
        </IconShell>
        <span>
          <span className="block text-[10px] uppercase tracking-[0.22em] text-bronze-400">
            {t('footer.phone')}
          </span>
          <span className="mt-1 block font-display text-lg text-cream group-hover:text-candle">
            {PHONE_DISPLAY}
          </span>
        </span>
      </a>
    );
  }

  return (
    <div className={`relative ${className}`}>
      <button
        ref={triggerRef}
        type="button"
        onClick={() => setMenuOpen((v) => !v)}
        className="group flex w-full items-start gap-3 rounded-md text-left transition-colors hover:text-candle"
        aria-expanded={menuOpen}
        aria-haspopup="menu"
      >
        <IconShell theme={iconTheme}>
          <Phone className="h-4 w-4" strokeWidth={1.75} />
        </IconShell>
        <span>
          <span className="block text-[10px] uppercase tracking-[0.22em] text-bronze-400">
            {t('footer.phone')}
          </span>
          <span className="mt-1 block font-display text-lg text-cream group-hover:text-candle">
            {PHONE_DISPLAY}
          </span>
        </span>
      </button>

      {menuOpen && (
        <>
          <button
            type="button"
            className="fixed inset-0 z-[40] cursor-default"
            aria-label={t('language.close', { defaultValue: 'Close' })}
            onClick={() => setMenuOpen(false)}
          />
          <div
            role="menu"
            className="absolute left-12 top-full z-[50] mt-2 min-w-[11rem] overflow-hidden rounded-md border border-spa-sage/25 bg-ember-900 py-1 shadow-lantern"
          >
            <a
              role="menuitem"
              href={TEL_HREF}
              className="flex items-center gap-2 px-4 py-2.5 text-sm text-cream hover:bg-spa-sage/15"
              onClick={() => setMenuOpen(false)}
            >
              <Phone className="h-4 w-4 text-spa-sage" strokeWidth={1.75} />
              {t('footer.phoneCall', { defaultValue: 'Call' })}
            </a>
            <button
              type="button"
              role="menuitem"
              className="flex w-full items-center gap-2 px-4 py-2.5 text-left text-sm text-cream hover:bg-spa-sage/15"
              onClick={() => void copyNumber()}
            >
              <Copy className="h-4 w-4 text-spa-sage" strokeWidth={1.75} />
              {copied ? t('footer.copied', { defaultValue: 'Copied' }) : t('footer.copyNumber', { defaultValue: 'Copy number' })}
            </button>
            <a
              role="menuitem"
              href={whatsAppUrl(t('whatsapp.inquiryMessage'))}
              target="_blank"
              rel="noopener noreferrer"
              className="flex items-center gap-2 px-4 py-2.5 text-sm text-cream hover:bg-spa-sage/15"
              onClick={() => setMenuOpen(false)}
            >
              <MessageCircle className="h-4 w-4 text-spa-sage" strokeWidth={1.75} />
              {t('footer.whatsapp')}
            </a>
          </div>
        </>
      )}
    </div>
  );
}

function IconShell({ children, theme = 'sage' }: { children: ReactNode; theme?: 'sage' | 'bronze' }) {
  return (
    <span
      className={`mt-0.5 flex h-10 w-10 shrink-0 items-center justify-center rounded-full border ${shellClass[theme]}`}
    >
      {children}
    </span>
  );
}