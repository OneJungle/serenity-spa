import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { BrandLogo } from '../components/BrandLogo';
import { LanguageSwitcher } from '../components/LanguageSwitcher';
import { WhatsAppButton } from '../components/WhatsAppButton';

export function MastersPageComingSoon() {
  const { t } = useTranslation();

  return (
    <div className="min-h-screen bg-ember-950 text-cream">
      <div className="grain">
        <header className="border-b border-bronze-500/15">
          <div className="mx-auto flex max-w-7xl items-center justify-between px-5 py-5 md:px-8">
            <Link to="/" className="flex items-center" aria-label="One J Spa">
              <BrandLogo size="sm" />
            </Link>
            <div className="flex items-center gap-4">
              <LanguageSwitcher iconClassName="text-ash hover:text-candle" />
              <Link
                to="/"
                className="inline-flex min-h-11 items-center text-xs uppercase tracking-[0.18em] text-bronze-300 hover:text-candle"
              >
                {t('masters.backHome')}
              </Link>
            </div>
          </div>
        </header>

        <main className="mx-auto max-w-xl px-5 py-20 text-center md:px-8 md:py-28">
          <p className="mb-4 text-[11px] uppercase tracking-[0.3em] text-bronze-400">
            {t('masters.eyebrow')}
          </p>
          <h1 className="font-display text-4xl md:text-5xl">{t('masters.title')}</h1>
          <p className="mt-6 text-lg leading-relaxed text-cream-muted">{t('masters.comingSoonBody')}</p>
          <p className="mt-4 text-sm text-ash">{t('masters.comingSoonHint')}</p>
          <div className="mt-10 flex justify-center">
            <WhatsAppButton />
          </div>
        </main>
      </div>
    </div>
  );
}