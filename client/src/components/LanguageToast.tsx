import {
  createContext,
  useCallback,
  useContext,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { useTranslation } from 'react-i18next';

type ToastContextValue = {
  showLanguageSwitched: (nativeLabel: string) => void;
};

const ToastContext = createContext<ToastContextValue | null>(null);

export function LanguageToastProvider({ children }: { children: ReactNode }) {
  const { t } = useTranslation();
  const [label, setLabel] = useState<string | null>(null);

  const showLanguageSwitched = useCallback((nativeLabel: string) => {
    setLabel(nativeLabel);
    window.setTimeout(() => setLabel(null), 2000);
  }, []);

  const value = useMemo(() => ({ showLanguageSwitched }), [showLanguageSwitched]);

  return (
    <ToastContext.Provider value={value}>
      {children}
      <AnimatePresence>
        {label && (
          <motion.div
            role="status"
            aria-live="polite"
            initial={{ opacity: 0, y: -16 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -12 }}
            transition={{ duration: 0.28, ease: [0.22, 1, 0.36, 1] }}
            className="pointer-events-none fixed inset-x-4 top-[max(1rem,env(safe-area-inset-top))] z-[10003] mx-auto max-w-md rounded-full border border-bronze-500/30 bg-ember-900/95 px-5 py-3 text-center text-sm text-cream shadow-lg backdrop-blur-md"
          >
            {t('language.switchedTo', { label })}
          </motion.div>
        )}
      </AnimatePresence>
    </ToastContext.Provider>
  );
}

export function useLanguageToast() {
  const ctx = useContext(ToastContext);
  if (!ctx) {
    throw new Error('useLanguageToast must be used within LanguageToastProvider');
  }
  return ctx;
}
