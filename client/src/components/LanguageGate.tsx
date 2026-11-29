import { useEffect, useState, type ReactNode } from 'react';
import { CustomCursor } from './CustomCursor';
import { LanguageModal } from './LanguageModal';
import { getStoredSiteLang } from '../i18n';

const LANG_PICKER_CLASS = 'lang-picker-active';

type Props = {
  children: ReactNode;
};

/** First visit only: compact language card. Returning visitors use saved localStorage choice. */
export function LanguageGate({ children }: Props) {
  const [needsChoice, setNeedsChoice] = useState(() => getStoredSiteLang() === null);

  useEffect(() => {
    const root = document.documentElement;
    if (needsChoice) root.classList.add(LANG_PICKER_CLASS);
    else root.classList.remove(LANG_PICKER_CLASS);
    return () => root.classList.remove(LANG_PICKER_CLASS);
  }, [needsChoice]);

  return (
    <>
      {!needsChoice && <CustomCursor />}
      <div
        className={
          needsChoice ? 'pointer-events-none select-none opacity-50 saturate-[0.85]' : undefined
        }
        aria-hidden={needsChoice}
      >
        {children}
      </div>
      {needsChoice && <LanguageModal onChosen={() => setNeedsChoice(false)} />}
    </>
  );
}