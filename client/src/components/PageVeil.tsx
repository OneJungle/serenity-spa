import { useEffect, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { useTranslation } from 'react-i18next';
import { BrandLogo } from './BrandLogo';

/** Studio Gusto–style intro veil: dark curtain lifts into the site. */
export function PageVeil() {
  const { t } = useTranslation();
  const [show, setShow] = useState(true);

  useEffect(() => {
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (reduced) {
      setShow(false);
      return;
    }
    const t = window.setTimeout(() => setShow(false), 1800);
    return () => window.clearTimeout(t);
  }, []);

  return (
    <AnimatePresence>
      {show && (
        <motion.div
          className="pointer-events-none fixed inset-0 z-[10000] flex items-center justify-center bg-ember-950"
          initial={{ clipPath: 'inset(0% 0% 0% 0%)' }}
          exit={{
            clipPath: 'inset(0% 0% 100% 0%)',
            transition: { duration: 1.15, ease: [0.76, 0, 0.24, 1] },
          }}
          aria-hidden
        >
          <motion.div
            className="text-center"
            initial={{ opacity: 0, y: 24, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -30, transition: { duration: 0.45 } }}
            transition={{ duration: 0.95, ease: [0.22, 1, 0.36, 1] }}
          >
            <BrandLogo size="lg" />
            <p className="mt-5 font-display text-sm tracking-[0.35em] text-bronze-400">
              {t('hero.brandTc')}
            </p>
          </motion.div>
          <motion.div
            className="absolute inset-x-0 bottom-0 h-px origin-left bg-gradient-to-r from-transparent via-bronze-400 to-transparent"
            initial={{ scaleX: 0 }}
            animate={{ scaleX: 1 }}
            transition={{ duration: 1.1, ease: [0.22, 1, 0.36, 1] }}
          />
        </motion.div>
      )}
    </AnimatePresence>
  );
}
