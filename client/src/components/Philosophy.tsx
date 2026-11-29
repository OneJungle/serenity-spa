import { useEffect, useRef } from 'react';
import { useTranslation } from 'react-i18next';
import gsap from 'gsap';

export function Philosophy() {
  const { t, i18n } = useTranslation();
  const section = useRef<HTMLElement>(null);
  const textRef = useRef<HTMLParagraphElement>(null);

  useEffect(() => {
    const ctx = gsap.context(() => {
      const words = textRef.current?.querySelectorAll('.word');
      if (!words?.length) return;

      gsap.fromTo(
        words,
        { opacity: 0.55, y: 18 },
        {
          opacity: 1,
          y: 0,
          ease: 'none',
          stagger: 0.04,
          scrollTrigger: {
            trigger: textRef.current,
            start: 'top 78%',
            end: 'bottom 40%',
            scrub: 1.4,
          },
        },
      );
    }, section);

    return () => ctx.revert();
  }, [i18n.language, t]);

  const highlights = t('philosophy.highlights', { defaultValue: '' });
  const words = t('philosophy.words', { defaultValue: '' });
  const highlightLines = (typeof highlights === 'string' ? highlights : '').split('\n').filter(Boolean);
  const lines = (typeof words === 'string' ? words : '').split('\n').filter(Boolean);

  return (
    <section id="philosophy" ref={section} className="relative py-28 md:py-40">
      <div data-stage className="section-stage mx-auto max-w-3xl px-5 md:px-8">
        <div>
          <p data-reveal className="mb-4 text-[11px] uppercase tracking-[0.3em] text-bronze-400">
            {t('philosophy.eyebrow')}
          </p>
          <h2 data-reveal className="font-display text-4xl text-cream md:text-5xl lg:text-6xl">
            {t('philosophy.title')}
          </h2>
          <div data-reveal className="divider-ember my-8 max-w-xs" />
          {highlightLines.length > 0 && (
            <div data-reveal className="mb-8 space-y-2 font-display text-lg leading-relaxed text-amber-glow text-glow md:text-xl md:leading-[1.65]">
              {highlightLines.map((line, i) => (
                <p key={i}>{line}</p>
              ))}
            </div>
          )}
          <p
            ref={textRef}
            data-reveal
            className="space-y-4 font-display text-xl leading-relaxed text-amber-glow text-glow md:text-2xl md:leading-[1.65]"
          >
            {lines.map((line, li) => (
              <span key={li} className="word block will-change-transform">
                {line}
              </span>
            ))}
          </p>
        </div>
      </div>
    </section>
  );
}