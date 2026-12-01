import { useEffect, useState } from 'react';
import { motion, useMotionValue, useSpring } from 'framer-motion';

const CURSOR_CLASS = 'has-custom-cursor';

function useFinePointer() {
  const [fine, setFine] = useState(false);
  useEffect(() => {
    const mq = window.matchMedia('(pointer: fine)');
    const update = () => setFine(mq.matches);
    update();
    mq.addEventListener('change', update);
    return () => mq.removeEventListener('change', update);
  }, []);
  return fine;
}

/**
 * Desktop (fine pointer) cursor, kept deliberately quiet: a small dot that trails the pointer a little, and a
 * hairline ring that opens only over something clickable. A `data-cursor` label, when present, is plain text
 * beside the ring (no chip, no border, no shadow).
 */
export function CustomCursor() {
  const finePointer = useFinePointer();
  const x = useMotionValue(-100);
  const y = useMotionValue(-100);
  const sx = useSpring(x, { stiffness: 260, damping: 30, mass: 0.35 });
  const sy = useSpring(y, { stiffness: 260, damping: 30, mass: 0.35 });
  const [hovering, setHovering] = useState(false);
  const [visible, setVisible] = useState(false);
  const [label, setLabel] = useState('');
  const [active, setActive] = useState(false);

  useEffect(() => {
    const root = document.documentElement;
    if (!finePointer) {
      root.classList.remove(CURSOR_CLASS);
      setActive(false);
      return;
    }

    root.classList.add(CURSOR_CLASS);
    setActive(true);

    if (!root.classList.contains('lang-picker-active')) {
      setVisible(true);
    }

    const interactive =
      'a, button, [data-cursor], input, textarea, select, label, [role="button"]';

    const onMove = (e: MouseEvent) => {
      x.set(e.clientX);
      y.set(e.clientY);
      setVisible(true);
    };

    const onOver = (e: MouseEvent) => {
      const target = (e.target as HTMLElement | null)?.closest?.(interactive) as
        | HTMLElement
        | null;
      if (target) {
        setHovering(true);
        setLabel(target.dataset.cursor || '');
      } else {
        setHovering(false);
        setLabel('');
      }
    };

    const onEnter = () => setVisible(true);
    const onLeave = () => {
      if (!document.documentElement.classList.contains('lang-picker-active')) setVisible(false);
    };

    window.addEventListener('mousemove', onMove, { passive: true });
    window.addEventListener('mouseover', onOver);
    document.documentElement.addEventListener('mouseenter', onEnter);
    document.addEventListener('mouseleave', onLeave);

    return () => {
      root.classList.remove(CURSOR_CLASS);
      setActive(false);
      window.removeEventListener('mousemove', onMove);
      window.removeEventListener('mouseover', onOver);
      document.documentElement.removeEventListener('mouseenter', onEnter);
      document.removeEventListener('mouseleave', onLeave);
    };
  }, [finePointer, x, y]);

  if (!finePointer || !active) return null;

  return (
    <motion.div
      aria-hidden
      className="pointer-events-none fixed left-0 top-0 z-[10100] h-9 w-9"
      style={{
        x: sx,
        y: sy,
        translateX: '-50%',
        translateY: '-50%',
        opacity: visible ? 1 : 0,
      }}
    >
      <span
        className={`absolute inset-0 rounded-full border border-cream/60 transition-[opacity,transform] duration-700 ease-out ${
          hovering ? 'scale-100 opacity-100' : 'scale-50 opacity-0'
        }`}
      />
      <span
        className={`absolute left-1/2 top-1/2 h-1.5 w-1.5 -translate-x-1/2 -translate-y-1/2 rounded-full bg-cream shadow-[0_0_0_1px_rgb(13_13_12/0.7)] transition-[transform,opacity] duration-500 ease-out ${
          hovering ? 'scale-50 opacity-70' : 'scale-100 opacity-90'
        }`}
      />
      {label ? (
        <span
          className="absolute left-full top-1/2 ml-2 max-w-[10rem] -translate-y-1/2 truncate whitespace-nowrap text-[10px] uppercase tracking-[0.2em] text-candle"
          style={{ textShadow: '0 0 2px var(--color-ember-950), 0 0 10px var(--color-ember-950)' }}
        >
          {label}
        </span>
      ) : null}
    </motion.div>
  );
}
