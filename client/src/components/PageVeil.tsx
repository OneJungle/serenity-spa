import { useEffect, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { useTranslation } from 'react-i18next';
import { BrandLogo } from './BrandLogo';

const SEEN_KEY = 'onej_noren_seen';
const HOLD_MS = 650;
const EASE = [0.65, 0, 0.35, 1] as const;

/** Two ink-coloured fabric panels with faint vertical folds, hung from a rod. */
const FABRIC =
  'repeating-linear-gradient(90deg, rgb(255 255 255 / 0.016) 0 1px, transparent 1px 46px), linear-gradient(180deg, rgb(0 0 0 / 0) 55%, rgb(231 182 106 / 0.05) 100%)';

/**
 * The intro plays once per browser session, never for a #hash deep link (the visitor already knows where
 * they are going) and never under prefers-reduced-motion.
 */
function shouldShow(): boolean {
  if (typeof window === 'undefined') return false;
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return false;
  if (window.location.hash) return false;
  try {
    return !window.sessionStorage.getItem(SEEN_KEY);
  } catch {
    return true;
  }
}

/** 暖簾 (noren): a dark curtain with a thin seam of light parts left and right (about 1.6 s in total). */
export function PageVeil() {
  const { t } = useTranslation();
  const [show, setShow] = useState(shouldShow);

  useEffect(() => {
    if (!show) return;
    try {
      window.sessionStorage.setItem(SEEN_KEY, '1');
    } catch {
      /* storage blocked: the intro still plays once per page load */
    }
    const timer = window.setTimeout(() => setShow(false), HOLD_MS);
    return () => window.clearTimeout(timer);
  }, [show]);

  return (
    <AnimatePresence>
      {show && (
        <div key="noren" className="pointer-events-none fixed inset-0 z-[10000]" aria-hidden>
          <motion.div
            className="absolute inset-y-0 left-0 w-1/2 border-t-2 border-ember-600 bg-ember-950"
            style={{ backgroundImage: FABRIC }}
            exit={{ x: '-100%', transition: { duration: 0.85, delay: 0.1, ease: EASE } }}
          />
          <motion.div
            className="absolute inset-y-0 right-0 w-1/2 border-t-2 border-ember-600 bg-ember-950"
            style={{ backgroundImage: FABRIC }}
            exit={{ x: '100%', transition: { duration: 0.85, delay: 0.1, ease: EASE } }}
          />
          <motion.div
            className="absolute inset-y-0 left-1/2 w-px bg-gradient-to-b from-transparent via-bronze-300/40 to-transparent"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0, transition: { duration: 0.3 } }}
            transition={{ duration: 0.6 }}
          />
          <motion.div
            className="absolute inset-0 flex items-center justify-center"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0, transition: { duration: 0.35 } }}
            transition={{ duration: 0.5, ease: 'easeOut' }}
          >
            <div className="text-center">
              <BrandLogo size="lg" />
              <p className="mt-5 font-display text-sm tracking-[0.35em] text-bronze-400">
                {t('hero.brandTc')}
              </p>
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}
