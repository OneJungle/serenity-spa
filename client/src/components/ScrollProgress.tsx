import { useEffect, useState } from 'react';
import { motion, useScroll, useSpring } from 'framer-motion';

/** Hairline progress rail at the right edge: present, but never competing with the text. */
export function ScrollProgress() {
  const { scrollYProgress } = useScroll();
  const scaleY = useSpring(scrollYProgress, { stiffness: 60, damping: 26, mass: 0.4 });
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    return scrollYProgress.on('change', (v) => setVisible(v > 0.02 && v < 0.98));
  }, [scrollYProgress]);

  return (
    <div
      className={`pointer-events-none fixed right-4 top-1/2 z-[60] hidden h-28 w-px -translate-y-1/2 overflow-hidden bg-bronze-500/10 md:block transition-opacity duration-[1400ms] ${
        visible ? 'opacity-100' : 'opacity-0'
      }`}
      aria-hidden
    >
      <motion.div
        className="absolute inset-x-0 top-0 origin-top bg-gradient-to-b from-bronze-300/70 to-bronze-500/40"
        style={{ scaleY, height: '100%' }}
      />
    </div>
  );
}
