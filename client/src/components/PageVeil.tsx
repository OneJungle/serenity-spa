import { useCallback, useEffect, useRef, useState } from 'react';
import { motion } from 'framer-motion';
import { useTranslation } from 'react-i18next';
import { BrandLogo } from './BrandLogo';

const SEEN_KEY = 'onej_noren_seen';
const HOLD_MS = 400;
const OPEN_S = 2.7;
const EASE = [0.22, 1, 0.36, 1] as const;
/** If a door never reports completion, enter the site shortly after the curtain should have opened. */
const FALLBACK_MS = HOLD_MS + OPEN_S * 1000 + 800;

/** Two ink-coloured fabric panels with faint vertical folds, hung from a rod. */
const FABRIC =
  'repeating-linear-gradient(90deg, rgb(255 255 255 / 0.016) 0 1px, transparent 1px 46px), linear-gradient(180deg, rgb(0 0 0 / 0) 55%, rgb(231 182 106 / 0.05) 100%)';

/** Deep links and reduced motion skip the doors. The curtain still plays only once per tab session. */
export function shouldPlayEntryVeil(): boolean {
  if (typeof window === 'undefined') return false;
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return false;
  if (window.location.hash) return false;
  try {
    return !window.sessionStorage.getItem(SEEN_KEY);
  } catch {
    return true;
  }
}

type PageVeilProps = {
  onComplete: () => void;
};

/**
 * 暖簾 (noren): a short pause, then the curtain parts left and right.
 * Mounted only after a language click. The site stays unmounted until both doors finish.
 */
export function PageVeil({ onComplete }: PageVeilProps) {
  const { t } = useTranslation();
  const [open, setOpen] = useState(false);
  const finished = useRef(false);
  const openedAt = useRef(0);
  const doors = useRef({ left: false, right: false });
  const onCompleteRef = useRef(onComplete);
  onCompleteRef.current = onComplete;

  const finish = useCallback(() => {
    if (finished.current) return;
    finished.current = true;
    try {
      window.sessionStorage.setItem(SEEN_KEY, '1');
    } catch {
      /* storage blocked: the parent still continues into the site */
    }
    onCompleteRef.current();
  }, []);

  useEffect(() => {
    const hold = window.setTimeout(() => {
      openedAt.current = performance.now();
      setOpen(true);
    }, HOLD_MS);
    const fallback = window.setTimeout(finish, FALLBACK_MS);
    return () => {
      window.clearTimeout(hold);
      window.clearTimeout(fallback);
    };
  }, [finish]);

  const doorDone = (side: 'left' | 'right') => {
    if (finished.current || openedAt.current === 0) return;
    if (performance.now() - openedAt.current < OPEN_S * 1000 - 250) return;
    doors.current[side] = true;
    if (doors.current.left && doors.current.right) finish();
  };

  return (
    <div data-entry-veil="" className="fixed inset-0 z-[10000] bg-ember-950" aria-hidden>
      <motion.div
        className="absolute inset-y-0 left-0 w-1/2 border-t-2 border-ember-600 bg-ember-950"
        style={{ backgroundImage: FABRIC }}
        initial={false}
        animate={open ? { x: '-100%' } : { x: '0%' }}
        transition={open ? { duration: OPEN_S, ease: EASE } : { duration: 0 }}
        onAnimationComplete={() => doorDone('left')}
      />
      <motion.div
        className="absolute inset-y-0 right-0 w-1/2 border-t-2 border-ember-600 bg-ember-950"
        style={{ backgroundImage: FABRIC }}
        initial={false}
        animate={open ? { x: '100%' } : { x: '0%' }}
        transition={open ? { duration: OPEN_S, ease: EASE } : { duration: 0 }}
        onAnimationComplete={() => doorDone('right')}
      />
      <motion.div
        className="absolute inset-y-0 left-1/2 w-px bg-gradient-to-b from-transparent via-bronze-300/40 to-transparent"
        initial={{ opacity: 0 }}
        animate={{ opacity: open ? 0 : 1 }}
        transition={open ? { duration: 1.1, ease: EASE } : { duration: 0.6 }}
      />
      <motion.div
        className="absolute inset-0 flex items-center justify-center"
        initial={{ opacity: 0 }}
        animate={{ opacity: open ? 0 : 1 }}
        transition={open ? { duration: 1.2, ease: EASE } : { duration: 0.5, ease: 'easeOut' }}
      >
        <div className="text-center">
          <BrandLogo size="lg" />
          <p className="mt-5 font-display text-sm tracking-[0.35em] text-bronze-400">{t('hero.brandTc')}</p>
        </div>
      </motion.div>
    </div>
  );
}
