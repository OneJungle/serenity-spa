import { useTranslation } from 'react-i18next';
import { WHATSAPP_LINK } from '../lib/brand';

const NEED_KEYS = ['n1', 'n2', 'n3'] as const;
const OFFER_KEYS = ['o1', 'o2', 'o3', 'o4'] as const;

function RecruitList({ labelKey, itemKeys, prefix }: { labelKey: string; itemKeys: readonly string[]; prefix: 'needs' | 'offers' }) {
  const { t } = useTranslation();
  const label = t(labelKey, { defaultValue: '' });
  const items = itemKeys
    .map((k) => t(`recruit.${prefix}.${k}`, { defaultValue: '' }))
    .filter(Boolean);

  if (!label || items.length === 0) return null;

  return (
    <div className="mt-8">
      <p className="mb-3 text-[11px] uppercase tracking-[0.28em] text-amber-glow">{label}</p>
      <ul className="space-y-3 text-sm text-cream-muted">
        {items.map((text) => (
          <li key={text} className="flex gap-3">
            <span className="mt-2 h-1 w-1 shrink-0 rounded-full bg-bronze-400" />
            {text}
          </li>
        ))}
      </ul>
    </div>
  );
}

export function Recruit() {
  const { t, i18n } = useTranslation();
  const hasStructured = i18n.exists('recruit.needs.n1');

  return (
    <section id="recruit" className="relative scroll-mt-24 py-28 md:py-40">
      <div data-stage className="section-stage relative overflow-hidden">
        <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_20%_50%,color-mix(in_srgb,var(--color-bronze-500)_15%,transparent),transparent_55%)]" />

        <div className="relative mx-auto grid max-w-7xl gap-10 px-5 md:grid-cols-12 md:px-8">
          <div className="md:col-span-7">
            <p data-reveal className="mb-4 text-[11px] uppercase tracking-[0.3em] text-bronze-400">
              {t('recruit.eyebrow')}
            </p>
            <h2 data-reveal className="font-display text-4xl text-cream md:text-6xl">{t('recruit.title')}</h2>
            <p data-reveal className="mt-5 max-w-xl text-cream-muted md:text-lg">{t('recruit.subtitle')}</p>
            <p data-reveal className="mt-4 max-w-xl text-sm leading-relaxed text-ash">{t('recruit.body')}</p>

            {hasStructured ? (
              <>
                <RecruitList labelKey="recruit.needsLabel" itemKeys={NEED_KEYS} prefix="needs" />
                <RecruitList labelKey="recruit.offersLabel" itemKeys={OFFER_KEYS} prefix="offers" />
              </>
            ) : (
              <ul className="mt-8 space-y-3 text-sm text-cream-muted">
                {(['p1', 'p2', 'p3'] as const).map((k) => (
                  <li key={k} className="flex gap-3">
                    <span className="mt-2 h-1 w-1 shrink-0 rounded-full bg-bronze-400" />
                    {t(`recruit.points.${k}`)}
                  </li>
                ))}
              </ul>
            )}

            <a
              data-reveal
              href={`${WHATSAPP_LINK}?text=${encodeURIComponent(t('recruit.waMessage'))}`}
              target="_blank"
              rel="noopener noreferrer"
              className="mt-10 inline-flex items-center gap-3 rounded-[4px] border border-bronze-400/40 bg-bronze-500/20 px-7 py-3.5 text-xs uppercase tracking-[0.22em] text-candle transition-colors hover:bg-bronze-500/35"
              data-cursor={t('recruit.cta')}
            >
              {t('recruit.cta')}
            </a>
          </div>
        </div>
      </div>
    </section>
  );
}