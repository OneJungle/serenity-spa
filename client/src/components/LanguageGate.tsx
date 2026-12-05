import { useCallback, useEffect, useState, type ReactNode } from 'react';
import { CustomCursor } from './CustomCursor';
import { LanguageModal } from './LanguageModal';
import { PageVeil, shouldPlayEntryVeil } from './PageVeil';
import { getStoredSiteLang } from '../i18n';
import { useBodyScrollLock } from '../hooks/useBodyScrollLock';

const LANG_PICKER_CLASS = 'lang-picker-active';

type Phase = 'pick' | 'veil' | 'ready';

type Props = {
  children: ReactNode;
};

function initialPhase(): Phase {
  if (getStoredSiteLang() === null) return 'pick';
  if (shouldPlayEntryVeil()) return 'veil';
  return 'ready';
}

/**
 * First visit: opaque language screen, then the door animation, then the site.
 * A saved language skips the screen. The doors play once per tab, never on in-app navigation.
 */
export function LanguageGate({ children }: Props) {
  const [phase, setPhase] = useState(initialPhase);
  const picking = phase === 'pick';

  // The language dialog locks scroll itself. Locking here at the same time fights that
  // cleanup and leaves the page stuck. The doors have no dialog, so the gate locks only then.
  useBodyScrollLock(phase === 'veil');

  useEffect(() => {
    const root = document.documentElement;
    if (picking) root.classList.add(LANG_PICKER_CLASS);
    else root.classList.remove(LANG_PICKER_CLASS);
    return () => root.classList.remove(LANG_PICKER_CLASS);
  }, [picking]);

  const onLanguageChosen = useCallback(() => {
    setPhase(shouldPlayEntryVeil() ? 'veil' : 'ready');
  }, []);

  const onVeilComplete = useCallback(() => {
    setPhase('ready');
  }, []);

  useEffect(() => {
    if (phase !== 'ready') return;
    const id = window.location.hash.replace(/^#/, '');
    if (!id) return;
    const frame = window.requestAnimationFrame(() => {
      document.getElementById(id)?.scrollIntoView({ block: 'start', behavior: 'instant' });
    });
    return () => window.cancelAnimationFrame(frame);
  }, [phase]);

  return (
    <>
      {phase === 'ready' && <CustomCursor />}
      {phase === 'ready' ? children : null}
      {phase === 'pick' && <LanguageModal onChosen={onLanguageChosen} />}
      {phase === 'veil' && <PageVeil onComplete={onVeilComplete} />}
    </>
  );
}
