import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { AnimatePresence, motion } from 'framer-motion';

export function FAQ() {
  const { t } = useTranslation();
  const [open, setOpen] = useState<number | null>(0);
  const rawItems = t('faq.items', { returnObjects: true });
  const items = Array.isArray(rawItems) ? (rawItems as { q: string; a: string }[]) : [];

  return (
    <section id="faq" className="relative py-28 md:py-40">
      <div data-stage className="section-stage mx-auto max-w-3xl px-5 md:px-8">
        <div className="mb-14 text-center">
          <p data-reveal className="mb-4 text-[11px] uppercase tracking-[0.3em] text-bronze-400">
            {t('faq.eyebrow')}
          </p>
          <h2 data-reveal className="font-display text-4xl text-cream md:text-5xl">{t('faq.title')}</h2>
        </div>

        <ul className="divide-y divide-bronze-500/15 border-y border-bronze-500/15">
          {items.map((item, i) => {
            const isOpen = open === i;
            return (
              <li key={i} data-reveal>
                <button
                  type="button"
                  className="flex w-full items-start justify-between gap-6 py-6 text-left"
                  aria-expanded={isOpen}
                  onClick={() => setOpen(isOpen ? null : i)}
                >
                  <span className="font-display text-xl text-cream md:text-2xl">{item.q}</span>
                  <span
                    className={`mt-2 shrink-0 text-bronze-400 transition-transform duration-500 ${
                      isOpen ? 'rotate-45' : ''
                    }`}
                    aria-hidden
                  >
                    +
                  </span>
                </button>
                <AnimatePresence initial={false}>
                  {isOpen && (
                    <motion.div
                      initial={{ height: 0, opacity: 0 }}
                      animate={{ height: 'auto', opacity: 1 }}
                      exit={{ height: 0, opacity: 0 }}
                      transition={{ duration: 0.45, ease: [0.22, 1, 0.36, 1] }}
                      className="overflow-hidden"
                    >
                      <p className="pb-7 pr-10 text-sm leading-relaxed text-cream-muted md:text-base">
                        {item.a}
                      </p>
                    </motion.div>
                  )}
                </AnimatePresence>
              </li>
            );
          })}
        </ul>
      </div>
    </section>
  );
}
