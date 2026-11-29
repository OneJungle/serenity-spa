const SELECTOR = '[data-reveal], [data-rise]';
const VISIBLE = 'reveal-visible';

export function initScrollReveal(scope: ParentNode = document): () => void {
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  const sections = scope.querySelectorAll('main section, footer, section[id]');
  const seen = new Set<Element>();

  const observer = new IntersectionObserver(
    (entries) => {
      for (const entry of entries) {
        if (!entry.isIntersecting) continue;
        entry.target.classList.add(VISIBLE);
        observer.unobserve(entry.target);
      }
    },
    {
      root: null,
      rootMargin: '0px 0px -6% 0px',
      threshold: 0.08,
    },
  );

  sections.forEach((section) => {
    const items = section.querySelectorAll(SELECTOR);
    items.forEach((el, index) => {
      if (seen.has(el)) return;
      seen.add(el);
      if (el instanceof HTMLElement) {
        el.style.setProperty('--reveal-delay', `${Math.min(index, 10) * 0.12}s`);
      }
      if (reduced) {
        el.classList.add(VISIBLE);
        return;
      }
      if (el.classList.contains(VISIBLE)) return;
      const rect = el.getBoundingClientRect();
      const inView = rect.bottom > 0 && rect.top < window.innerHeight * 0.94;
      if (inView) {
        el.classList.add(VISIBLE);
        return;
      }
      observer.observe(el);
    });
  });

  return () => observer.disconnect();
}