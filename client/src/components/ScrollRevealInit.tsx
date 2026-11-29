import { useEffect } from 'react';
import { useLocation } from 'react-router-dom';
import i18n from '../i18n';
import { initScrollReveal } from '../lib/scrollReveal';

/** Re-bind reveal after route changes and after locale remounts (new nodes start hidden). */
export function ScrollRevealInit() {
  const { pathname } = useLocation();

  useEffect(() => {
    let dispose = () => {};
    let raf = 0;

    const bind = () => {
      dispose();
      dispose = initScrollReveal(document);
    };

    const schedule = () => {
      window.cancelAnimationFrame(raf);
      raf = window.requestAnimationFrame(bind);
    };

    schedule();

    const onLanguageChanged = () => {
      schedule();
    };

    const mutations = new MutationObserver(schedule);
    mutations.observe(document.body, { childList: true, subtree: true });

    i18n.on('languageChanged', onLanguageChanged);
    return () => {
      window.cancelAnimationFrame(raf);
      mutations.disconnect();
      i18n.off('languageChanged', onLanguageChanged);
      dispose();
    };
  }, [pathname]);

  return null;
}