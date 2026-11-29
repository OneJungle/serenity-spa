import { useCallback, useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { AnimatePresence, motion } from 'framer-motion';
import { Languages, X } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import {
  DEFAULT_SITE_LANG,
  languageLabel,
  MORE_LANGUAGE_OPTIONS,
  QUICK_LANGUAGE_OPTIONS,
  type SiteLang,
} from '../i18n/languages';
import { setLanguage } from '../i18n';
import { useBodyScrollLock } from '../hooks/useBodyScrollLock';
import { useLanguageToast } from './LanguageToast';
import { BrandLogo } from './BrandLogo';

export type LanguagePickDialogProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** First visit: optional skip applies default 繁體中文. */
  welcome?: boolean;
  onApplied?: () => void;
};

function isSelected(current: string, code: SiteLang) {
  return current === code || current.startsWith(`${code}-`);
}

export function LanguagePickDialog({
  open,
  onOpenChange,
  welcome = false,
  onApplied,
}: LanguagePickDialogProps) {
  const { t, i18n } = useTranslation();
  const { showLanguageSwitched } = useLanguageToast();
  const [showMore, setShowMore] = useState(false);
  const pickingRef = useRef(false);
  const dialogRef = useRef<HTMLDivElement>(null);

  useBodyScrollLock(open);

  useEffect(() => {
    if (!open) setShowMore(false);
  }, [open]);

  const close = useCallback(() => {
    onOpenChange(false);
    setShowMore(false);
  }, [onOpenChange]);

  const apply = useCallback(
    async (code: SiteLang) => {
      if (pickingRef.current) return;
      pickingRef.current = true;
      try {
        await setLanguage(code);
        showLanguageSwitched(languageLabel(code));
        onApplied?.();
        close();
      } finally {
        window.setTimeout(() => {
          pickingRef.current = false;
        }, 320);
      }
    },
    [close, onApplied, showLanguageSwitched],
  );

  const pick = (code: SiteLang) => {
    void apply(code);
  };

  const continueWithDefault = () => {
    void apply(DEFAULT_SITE_LANG);
  };

  if (typeof document === 'undefined') return null;

  return createPortal(
    <AnimatePresence>
      {open && (
        <div
          className="lang-picker-root fixed inset-0 z-[10001] flex items-center justify-center p-4 sm:p-6"
          role="presentation"
        >
          <motion.button
            type="button"
            aria-label={welcome ? t('language.done') : t('language.close', { defaultValue: 'Close' })}
            className="absolute inset-0 bg-ember-950/55 backdrop-blur-sm"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => (welcome ? void continueWithDefault() : close())}
          />

          <motion.div
            ref={dialogRef}
            role="dialog"
            aria-modal="true"
            aria-labelledby="lang-dialog-title"
            initial={{ opacity: 0, y: 16, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 12, scale: 0.98 }}
            transition={{ duration: 0.35, ease: [0.22, 1, 0.36, 1] }}
            className="relative z-10 w-full max-w-md overflow-hidden rounded-2xl border border-spa-sage/25 bg-spa-linen/95 shadow-[0_24px_80px_rgba(12,10,9,0.45)]"
            onClick={(e) => e.stopPropagation()}
          >
            {!welcome && (
              <button
                type="button"
                onClick={close}
                className="absolute right-3 top-3 flex h-9 w-9 items-center justify-center rounded-full border border-bronze-500/20 text-ash transition-colors hover:border-spa-sage/40 hover:text-ember-900"
                aria-label={t('language.close', { defaultValue: 'Close' })}
              >
                <X className="h-4 w-4" strokeWidth={1.75} aria-hidden />
              </button>
            )}

            <div className="border-b border-bronze-500/10 px-6 pb-5 pt-7 text-center">
              {welcome && <BrandLogo size="sm" className="mx-auto opacity-90" />}
              <div className="mt-4 inline-flex items-center gap-2 text-spa-sage-muted">
                <Languages className="h-4 w-4" strokeWidth={1.75} aria-hidden />
                <span className="text-[10px] uppercase tracking-[0.28em]">
                  {welcome ? t('language.welcomeEyebrow', { defaultValue: 'Welcome' }) : t('language.switchLabel')}
                </span>
              </div>
              <h2
                id="lang-dialog-title"
                className="mt-3 font-display text-2xl text-ember-950 md:text-[1.65rem]"
              >
                {welcome ? t('language.modalTitle') : t('language.switchLabel')}
              </h2>
              {welcome && (
                <p className="mt-2 text-sm leading-relaxed text-ember-800/80">{t('language.modalSubtitle')}</p>
              )}
            </div>

            <motion.div className="px-5 py-5" layout>
              <ul className="grid grid-cols-1 gap-2 sm:grid-cols-3" role="listbox" aria-label={t('language.switchLabel')}>
                {QUICK_LANGUAGE_OPTIONS.map((opt) => (
                  <LangOption
                    key={opt.code}
                    label={opt.label}
                    selected={isSelected(i18n.language, opt.code)}
                    onPick={() => pick(opt.code)}
                  />
                ))}
              </ul>

              {showMore ? (
                <ul className="mt-3 grid grid-cols-2 gap-2" role="listbox">
                  {MORE_LANGUAGE_OPTIONS.map((opt) => (
                    <LangOption
                      key={opt.code}
                      label={opt.label}
                      selected={isSelected(i18n.language, opt.code)}
                      onPick={() => pick(opt.code)}
                      compact
                    />
                  ))}
                </ul>
              ) : (
                <button
                  type="button"
                  onClick={() => setShowMore(true)}
                  className="mt-4 w-full rounded-xl border border-dashed border-spa-sage/35 px-4 py-2.5 text-sm text-spa-sage-muted transition-colors hover:border-spa-sage/55 hover:text-ember-900"
                >
                  {t('language.expandAll')}
                </button>
              )}
            </motion.div>

            {welcome && (
              <div className="border-t border-bronze-500/10 bg-spa-pearl/80 px-5 py-4">
                <button
                  type="button"
                  onClick={() => continueWithDefault()}
                  className="w-full rounded-xl bg-spa-sage/90 py-3.5 font-display text-lg text-spa-linen shadow-sm transition-all duration-300 hover:bg-spa-sage"
                >
                  {t('language.done')}
                </button>
              </div>
            )}
          </motion.div>
        </div>
      )}
    </AnimatePresence>,
    document.body,
  );
}

function LangOption({
  label,
  selected,
  onPick,
  compact = false,
}: {
  label: string;
  selected: boolean;
  onPick: () => void;
  compact?: boolean;
}) {
  return (
    <li role="presentation">
      <button
        type="button"
        role="option"
        aria-selected={selected}
        onClick={(e) => {
          e.stopPropagation();
          onPick();
        }}
        className={`flex w-full items-center justify-between gap-2 rounded-xl border px-4 py-3 text-left transition-all duration-300 ${
          compact ? 'py-2.5 text-sm' : ''
        } ${
          selected
            ? 'border-spa-sage/50 bg-spa-sage/15 text-ember-950 shadow-sm'
            : 'border-bronze-500/15 bg-white/50 text-ember-800 hover:border-spa-sage/35 hover:bg-white/80'
        }`}
      >
        <span className="font-display text-base leading-tight">{label}</span>
        {selected && (
          <span className="text-[11px] uppercase tracking-widest text-spa-sage" aria-hidden>
            ✓
          </span>
        )}
      </button>
    </li>
  );
}