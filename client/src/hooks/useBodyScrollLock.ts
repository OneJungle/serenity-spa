import { useEffect } from 'react';

type LenisLike = { stop?: () => void; start?: () => void };

/** Lock page scroll while overlays are open without breaking Lenis after close. */
export function useBodyScrollLock(locked: boolean) {
  useEffect(() => {
    if (!locked || typeof document === 'undefined') return;

    const html = document.documentElement;
    const body = document.body;
    const prevHtmlOverflow = html.style.overflow;
    const prevBodyOverflow = body.style.overflow;
    const lenis = (window as unknown as { __lenis?: LenisLike }).__lenis;

    html.style.overflow = 'hidden';
    body.style.overflow = 'hidden';
    lenis?.stop?.();

    return () => {
      html.style.overflow = prevHtmlOverflow;
      body.style.overflow = prevBodyOverflow;
      lenis?.start?.();
    };
  }, [locked]);
}