import { useEffect, useRef } from 'react';
import Lenis from 'lenis';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

/**
 * Immersive Garden / Studio Gusto inspired scroll:
 * long inertia, scrubbed depth transitions, clip-path section reveals.
 */
export function SmoothScroll({ children }: { children: React.ReactNode }) {
  const rootRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    const lenis = new Lenis({
      duration: reduced ? 0.6 : 1.45,
      easing: (t) => Math.min(1, 1.001 - Math.pow(2, -10 * t)),
      smoothWheel: !reduced,
      touchMultiplier: 1.6,
      wheelMultiplier: 0.92,
      autoRaf: false,
    });

    (window as unknown as { __lenis?: Lenis }).__lenis = lenis;

    lenis.on('scroll', ScrollTrigger.update);

    ScrollTrigger.scrollerProxy(document.documentElement, {
      scrollTop(value?: number) {
        if (typeof value === 'number') {
          lenis.scrollTo(value, { immediate: true });
        }
        return lenis.scroll;
      },
      getBoundingClientRect() {
        return {
          top: 0,
          left: 0,
          width: window.innerWidth,
          height: window.innerHeight,
        };
      },
      pinType: document.documentElement.style.transform ? 'transform' : 'fixed',
    });

    ScrollTrigger.defaults({ scroller: document.documentElement });
    const ticker = (time: number) => {
      lenis.raf(time * 1000);
    };
    gsap.ticker.add(ticker);
    gsap.ticker.lagSmoothing(0);

    const root = rootRef.current;

    const onResize = () => ScrollTrigger.refresh();
    window.addEventListener('resize', onResize);

    const onClick = (e: MouseEvent) => {
      const a = (e.target as HTMLElement | null)?.closest?.('a[href^="#"]') as
        | HTMLAnchorElement
        | null;
      if (!a) return;
      const id = a.getAttribute('href');
      if (!id || id === '#') return;
      const target = document.querySelector(id);
      if (!target) return;
      e.preventDefault();
      lenis.scrollTo(target as HTMLElement, { offset: -20, duration: reduced ? 0.5 : 1.6 });
    };
    document.addEventListener('click', onClick);

    if (reduced) {
      requestAnimationFrame(() => ScrollTrigger.refresh());
      return () => {
        document.removeEventListener('click', onClick);
        window.removeEventListener('resize', onResize);
        gsap.ticker.remove(ticker);
        lenis.destroy();
        delete (window as unknown as { __lenis?: Lenis }).__lenis;
      };
    }

    const stages = root
      ? Array.from(root.querySelectorAll<HTMLElement>('[data-stage]'))
      : [];

    const ctx = gsap.context(() => {
      stages.forEach((stage, i) => {
        const section = stage.closest('section') ?? stage;

        if (i > 0) {
          gsap.fromTo(
            stage,
            {
              clipPath: 'inset(14% 0% 0% 0%)',
              scale: 1.06,
              y: 48,
              filter: 'brightness(0.55)',
            },
            {
              clipPath: 'inset(0% 0% 0% 0%)',
              scale: 1,
              y: 0,
              filter: 'brightness(1)',
              ease: 'none',
              scrollTrigger: {
                trigger: section,
                start: 'top 92%',
                end: 'top 28%',
                scrub: 1.35,
              },
            },
          );
        }

        if (i < stages.length - 1) {
          gsap.to(stage, {
            scale: 0.94,
            y: -36,
            opacity: 0.4,
            filter: 'brightness(0.45)',
            ease: 'none',
            scrollTrigger: {
              trigger: section,
              start: 'bottom 78%',
              end: 'bottom top',
              scrub: 1.35,
            },
          });
        }

        stage.querySelectorAll<HTMLElement>('[data-parallax]').forEach((media) => {
          const speed = Number(media.dataset.parallax) || 12;
          gsap.fromTo(
            media,
            { yPercent: -speed },
            {
              yPercent: speed,
              ease: 'none',
              scrollTrigger: {
                trigger: section,
                start: 'top bottom',
                end: 'bottom top',
                scrub: true,
              },
            },
          );
        });

      });
    }, rootRef);

    requestAnimationFrame(() => ScrollTrigger.refresh());

    return () => {
      document.removeEventListener('click', onClick);
      window.removeEventListener('resize', onResize);
      gsap.ticker.remove(ticker);
      ctx.revert();
      ScrollTrigger.scrollerProxy(document.documentElement);
      ScrollTrigger.defaults({ scroller: undefined });
      lenis.destroy();
      delete (window as unknown as { __lenis?: Lenis }).__lenis;
      ScrollTrigger.getAll().forEach((t) => t.kill());
    };
  }, []);

  return (
    <div ref={rootRef} className="immersive-root">
      {children}
    </div>
  );
}
