import { useEffect, useState } from 'react';
import { useParams, useSearchParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { setLanguage } from '../i18n';
import { isSiteLang } from '../i18n/languages';
import { applyBookingLink, type BookingLinkResult } from '../lib/website-booking';
import { BrandLogo } from '../components/BrandLogo';

export function BookingLinkPage({ action }: { action: 'confirm' | 'cancel' }) {
  const { token = '' } = useParams();
  const [params] = useSearchParams();
  const { t, i18n } = useTranslation();
  const [result, setResult] = useState<BookingLinkResult | null>(null);
  const [problem, setProblem] = useState<'used' | 'expired' | null>(null);

  useEffect(() => {
    const lang = params.get('lang');
    if (lang && isSiteLang(lang) && i18n.language !== lang) {
      void setLanguage(lang);
    }
  }, [params, i18n.language]);

  useEffect(() => {
    let cancelled = false;
    applyBookingLink(action, token)
      .then((row) => {
        if (!cancelled) setResult(row);
      })
      .catch((reason: unknown) => {
        if (cancelled) return;
        const message = reason instanceof Error ? reason.message : '';
        setProblem(message.includes('link expired') ? 'expired' : 'used');
      });
    return () => {
      cancelled = true;
    };
  }, [action, token]);

  return (
    <main className="flex min-h-screen items-center justify-center bg-ember-950 px-5 text-cream">
      <div className="w-full max-w-md border border-bronze-500/20 bg-ember-900/70 p-8 text-center">
        <BrandLogo size="sm" />
        <h1 className="mt-8 font-display text-3xl">
          {problem
            ? t('booking.linkProblem')
            : result
              ? t(action === 'confirm' ? 'booking.confirmedTitle' : 'booking.cancelledTitle')
              : t('booking.working')}
        </h1>
        {problem ? (
          <p className="mt-4 text-sm text-ash">
            {t(problem === 'expired' ? 'booking.linkExpired' : 'booking.linkUsed')}
          </p>
        ) : null}
        {result ? (
          <dl className="mt-8 space-y-2 text-left text-sm text-cream-muted">
            <div className="flex justify-between gap-4">
              <dt>{t('booking.master')}</dt>
              <dd className="text-cream">{result.staffName}</dd>
            </div>
            <div className="flex justify-between gap-4">
              <dt>{t('booking.date')}</dt>
              <dd className="text-cream">{result.date}</dd>
            </div>
            <div className="flex justify-between gap-4">
              <dt>{t('booking.time')}</dt>
              <dd className="text-cream">{result.startTime}</dd>
            </div>
            <div className="flex justify-between gap-4">
              <dt>{t('booking.name')}</dt>
              <dd className="text-cream">{result.name}</dd>
            </div>
          </dl>
        ) : null}
      </div>
    </main>
  );
}
