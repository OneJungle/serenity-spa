import { useEffect } from 'react';

/**
 * Wrapper of the home route. Scrolling is native: no inertia, no scroll-jacking, and sections no longer scale,
 * dim or clip while you read. The component (and its `.immersive-root` element) stays so the route tree is unchanged.
 *
 * The only scripted scrolling is the glide to an in-page anchor after a click, exactly as before: the section lands
 * 20px from the top (plus its CSS scroll-margin), ease-out, 1.6 s (0.5 s with reduced motion), and the URL is not
 * touched. It is driven from JS on purpose: with native `scroll-behavior: smooth` Chromium cancels the animation
 * when anything animates layout at the same moment (the mobile menu collapsing), so the menu links did nothing.
 * Any wheel, touch, key or scrollbar input hands control back to the visitor immediately.
 */
const GLIDE_MS = 1600;
const GLIDE_MS_REDUCED = 500;
const LANDING_OFFSET = 20;
const easeOutExpo = (t: number) => Math.min(1, 1.001 - Math.pow(2, -10 * t));

export function SmoothScroll({ children }: { children: React.ReactNode }) {
  useEffect(() => {
    const reducedQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
    let raf = 0;

    const stop = () => {
      if (raf) cancelAnimationFrame(raf);
      raf = 0;
    };

    const destinationFor = (el: HTMLElement) => {
      const margin = parseFloat(getComputedStyle(el).scrollMarginTop) || 0;
      const max = document.documentElement.scrollHeight - window.innerHeight;
      const top = el.getBoundingClientRect().top + window.scrollY - margin - LANDING_OFFSET;
      return Math.max(0, Math.min(max, top));
    };

    const glideTo = (el: HTMLElement) => {
      stop();
      const from = window.scrollY;
      if (Math.abs(destinationFor(el) - from) < 1) return;
      const duration = reducedQuery.matches ? GLIDE_MS_REDUCED : GLIDE_MS;
      const startedAt = performance.now();
      let lastSet = from;

      const step = (now: number) => {
        // Scrolled by someone else (scrollbar drag, find-in-page, another script): let go.
        if (Math.abs(window.scrollY - lastSet) > 3) {
          raf = 0;
          return;
        }
        // The frame timestamp can predate `startedAt` (the click is handled after the frame began), so clamp t to 0..1:
        // a negative t would put us before `from`, get clamped by the browser and look like "scrolled by someone else".
        const t = Math.max(0, Math.min(1, (now - startedAt) / duration));
        lastSet = from + (destinationFor(el) - from) * easeOutExpo(t);
        window.scrollTo({ top: lastSet, behavior: 'instant' });
        raf = t < 1 ? requestAnimationFrame(step) : 0;
      };
      raf = requestAnimationFrame(step);
    };

    const onClick = (e: MouseEvent) => {
      if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      const a = (e.target as Element | null)?.closest?.('a[href^="#"]');
      if (!a) return;
      const id = a.getAttribute('href');
      if (!id || id === '#') return;
      let target: Element | null = null;
      try {
        target = document.querySelector(id);
      } catch {
        return;
      }
      if (!target) return;
      e.preventDefault();
      glideTo(target as HTMLElement);
    };

    document.addEventListener('click', onClick);
    window.addEventListener('wheel', stop, { passive: true });
    window.addEventListener('touchstart', stop, { passive: true });
    window.addEventListener('keydown', stop);
    return () => {
      stop();
      document.removeEventListener('click', onClick);
      window.removeEventListener('wheel', stop);
      window.removeEventListener('touchstart', stop);
      window.removeEventListener('keydown', stop);
    };
  }, []);

  return <div className="immersive-root">{children}</div>;
}
