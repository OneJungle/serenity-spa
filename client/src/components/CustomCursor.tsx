import { useEffect, useState } from 'react';
import { motion, useMotionValue, useSpring } from 'framer-motion';

const CURSOR_CLASS = 'has-custom-cursor';
const DOT_SIZE = 16;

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

export function CustomCursor() {
  const finePointer = useFinePointer();
  const x = useMotionValue(-100);
  const y = useMotionValue(-100);
  const sx = useSpring(x, { stiffness: 420, damping: 34, mass: 0.32 });
  const sy = useSpring(y, { stiffness: 420, damping: 34, mass: 0.32 });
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
      className="pointer-events-none fixed left-0 top-0 z-[10100]"
      style={{
        x: sx,
        y: sy,
        translateX: '-50%',
        translateY: '-50%',
        opacity: visible ? 1 : 0,
      }}
    >
      <div className="relative flex items-center">
        <div
          className={`shrink-0 rounded-full bg-cream transition-[transform,box-shadow] duration-200 ${
            hovering ? 'scale-110' : 'scale-100'
          }`}
          style={{
            width: DOT_SIZE,
            height: DOT_SIZE,
            boxShadow: hovering
              ? '0 0 0 1px #1a120e, 0 0 0 3px rgba(240,220,192,0.95), 0 0 0 5px rgba(26,18,14,0.85), 0 0 16px rgba(201,138,74,0.4)'
              : '0 0 0 1px #1a120e, 0 0 0 3px rgba(243,234,220,1), 0 0 0 5px rgba(26,18,14,0.9), 0 2px 10px rgba(0,0,0,0.5)',
          }}
        />
        {label ? (
          <span className="ml-3 max-w-[10rem] truncate rounded-sm border border-bronze-500/40 bg-ember-950/95 px-2 py-1 text-[9px] uppercase tracking-[0.18em] text-cream shadow-lg backdrop-blur-sm">
            {label}
          </span>
        ) : null}
      </div>
    </motion.div>
  );
}