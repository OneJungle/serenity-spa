import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { motion } from 'framer-motion';
import {
  fetchMasterAvailability,
  fetchMasters,
  postMasterComment,
  type MasterBundle,
} from '../lib/api';
import { mediaUrl } from '../lib/brand';
import { preferMasterForBooking } from '../components/Booking';
import { BrandLogo } from '../components/BrandLogo';
import { pickLocalizedMasterFields, pickZhEn } from '../i18n/localeHelpers';
import { LanguageSwitcher } from '../components/LanguageSwitcher';
import { WEBSITE_MASTERS_FULL_ENABLED } from '../lib/featureFlags';
import { MastersPageComingSoon } from './MastersPageComingSoon';

export function MastersPage() {
  if (!WEBSITE_MASTERS_FULL_ENABLED) return <MastersPageComingSoon />;
  return <MastersPageFull />;
}

function MastersPageFull() {
  const { t, i18n } = useTranslation();
  const lng = i18n.language;
  const [masters, setMasters] = useState<MasterBundle[]>([]);
  const [loading, setLoading] = useState(true);
  const [activeId, setActiveId] = useState<number | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const data = await fetchMasters();
      setMasters(data.masters);
      if (data.masters.length && activeId === null) {
        setActiveId(data.masters[0].master.id);
      }
    } catch {
      setMasters([]);
    } finally {
      setLoading(false);
    }
  }, [activeId]);

  useEffect(() => {
    void load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const active = masters.find((m) => m.master.id === activeId) ?? masters[0];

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

        <main className="mx-auto max-w-7xl px-5 py-14 md:px-8 md:py-20">
          <div className="mb-14 max-w-2xl">
            <p className="mb-4 text-[11px] uppercase tracking-[0.3em] text-bronze-400">
              {t('masters.eyebrow')}
            </p>
            <h1 className="font-display text-4xl md:text-6xl">{t('masters.title')}</h1>
            <p className="mt-5 text-cream-muted md:text-lg">{t('masters.subtitle')}</p>
          </div>

          {loading ? (
            <p className="text-ash">{t('booking.loading')}</p>
          ) : masters.length === 0 ? (
            <p className="text-ash">—</p>
          ) : (
            <div className="grid gap-12 lg:grid-cols-12">
              <aside className="lg:col-span-4">
                <ul className="space-y-3">
                  {masters.map((item) => {
                    const m = item.master;
                    const selected = active?.master.id === m.id;
                    return (
                      <li key={m.id}>
                        <button
                          type="button"
                          onClick={() => setActiveId(m.id)}
                          className={`flex w-full items-center gap-4 border p-3 text-left transition-all duration-500 ${
                            selected
                              ? 'border-bronze-400 bg-bronze-500/10'
                              : 'border-bronze-500/15 hover:border-bronze-400/40'
                          }`}
                        >
                          {mediaUrl(m.avatar_url) ? (
                            <img
                              src={mediaUrl(m.avatar_url)}
                              alt={pickZhEn(m.name_zh, m.name_en, lng)}
                              className="warm-grade h-16 w-14 object-cover"
                            />
                          ) : (
                            <span className="flex h-16 w-14 items-center justify-center border border-bronze-500/20 bg-ember-900/60 font-display text-lg text-bronze-400">
                              {pickZhEn(m.name_zh, m.name_en, lng).charAt(0)}
                            </span>
                          )}
                          <div>
                            <p className="font-display text-xl">
                              {pickZhEn(m.name_zh, m.name_en, lng)}
                            </p>
                            <p className="text-xs text-ash">
                              {pickZhEn(m.title_zh, m.title_en, lng)}
                            </p>
                          </div>
                        </button>
                      </li>
                    );
                  })}
                </ul>
              </aside>

              {active && (
                <MasterDetail
                  key={active.master.id}
                  bundle={active}
                  lng={lng}
                  onCommented={load}
                />
              )}
            </div>
          )}
        </main>
      </div>
    </div>
  );
}

function MasterDetail({
  bundle,
  lng,
  onCommented,
}: {
  bundle: MasterBundle;
  lng: string;
  onCommented: () => Promise<void>;
}) {
  const { t } = useTranslation();
  const m = bundle.master;
  const localized = pickLocalizedMasterFields(bundle, lng);
  const [name, setName] = useState('');
  const [body, setBody] = useState('');
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [availability, setAvailability] = useState<{ date: string; slots: string[] }[]>([]);
  const [loadingAvail, setLoadingAvail] = useState(false);

  useEffect(() => {
    let cancelled = false;
    setLoadingAvail(true);
    fetchMasterAvailability(m.id, { days: 7, duration: 60 })
      .then((data) => {
        if (!cancelled) setAvailability(data.availability);
      })
      .catch(() => {
        if (!cancelled) setAvailability([]);
      })
      .finally(() => {
        if (!cancelled) setLoadingAvail(false);
      });
    return () => {
      cancelled = true;
    };
  }, [m.id]);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim() || !body.trim()) return;
    setSending(true);
    setError(null);
    try {
      await postMasterComment(m.id, name.trim(), body.trim());
      setBody('');
      await onCommented();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Error');
    } finally {
      setSending(false);
    }
  };

  const bookThisMaster = () => {
    preferMasterForBooking(m.id);
  };

  return (
    <motion.div
      className="lg:col-span-8"
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.7, ease: [0.22, 1, 0.36, 1] }}
    >
      <div className={`grid gap-6 ${mediaUrl(m.avatar_url) ? 'sm:grid-cols-2' : ''}`}>
        {mediaUrl(m.avatar_url) ? (
          <div className="img-hover-luxe aspect-[3/4]">
            <img
              src={mediaUrl(m.avatar_url)}
              alt={localized.name}
              className="warm-grade h-full w-full object-cover"
            />
          </div>
        ) : null}
        <div className="flex flex-col justify-end">
          <h2 className="font-display text-4xl md:text-5xl">
            {localized.name}
          </h2>
          <p className="mt-2 text-sm tracking-[0.15em] text-bronze-400">
            {localized.title}
          </p>
          <p className="mt-6 text-cream-muted leading-relaxed">
            {localized.bio}
          </p>
          <Link
            to="/#booking"
            onClick={bookThisMaster}
            className="mt-8 inline-flex w-fit rounded-[4px] bg-bronze-500/90 px-6 py-3 text-xs uppercase tracking-[0.2em] text-ember-950 ring-1 ring-inset ring-candle/25 hover:bg-amber-glow"
          >
            {t('masters.bookThis')}
          </Link>
        </div>
      </div>

      <div className="mt-10 border border-bronze-500/15 bg-ember-900/40 p-5 md:p-6">
        <h3 className="mb-4 text-[11px] uppercase tracking-[0.28em] text-bronze-400">
          {t('masters.availability')}
        </h3>
        {loadingAvail ? (
          <p className="text-sm text-ash">{t('booking.loading')}</p>
        ) : availability.length === 0 ? (
          <p className="text-sm text-ash">{t('masters.availabilityEmpty')}</p>
        ) : (
          <ul className="space-y-3">
            {availability.slice(0, 5).map((day) => (
              <li
                key={day.date}
                className="flex flex-wrap items-baseline gap-x-3 gap-y-1 text-sm"
              >
                <span className="min-w-[6.5rem] text-cream">{day.date}</span>
                <span className="text-cream-muted">
                  {day.slots.slice(0, 4).join(' · ')}
                  {day.slots.length > 4
                    ? ` · +${day.slots.length - 4} ${t('masters.slotsMore')}`
                    : ''}
                </span>
              </li>
            ))}
          </ul>
        )}
      </div>

      {bundle.photos.some((p) => mediaUrl(p.url)) && (
        <div className="mt-14">
          <h3 className="mb-6 text-[11px] uppercase tracking-[0.28em] text-bronze-400">
            {t('masters.gallery')}
          </h3>
          <div className="grid grid-cols-2 gap-3 md:grid-cols-3">
            {bundle.photos
              .filter((p) => mediaUrl(p.url))
              .map((p) => (
              <div key={p.id} className="img-hover-luxe aspect-[3/4]">
                <img
                  src={mediaUrl(p.url)}
                  alt={`${pickZhEn(bundle.master.name_zh, bundle.master.name_en, lng)} — ${t('hero.seoHeading')}`}
                  className="warm-grade h-full w-full object-cover"
                />
              </div>
            ))}
          </div>
        </div>
      )}

      <div className="mt-14 border-t border-bronze-500/15 pt-10">
        <h3 className="mb-6 text-[11px] uppercase tracking-[0.28em] text-bronze-400">
          {t('masters.comments')}
        </h3>

        <ul className="mb-10 space-y-5">
          {bundle.comments.length === 0 && (
            <li className="text-sm text-ash">{t('masters.emptyComments')}</li>
          )}
          {bundle.comments.map((c) => (
            <li key={c.id} className="border-l border-bronze-500/30 pl-4">
              <div className="flex items-center gap-2 text-xs text-ash">
                <span className="text-cream-muted">{c.author_name}</span>
                {c.is_admin ? (
                  <span className="rounded-sm border border-bronze-500/40 px-1.5 py-0.5 text-[9px] tracking-wider text-bronze-300">
                    {t('masters.adminBadge')}
                  </span>
                ) : null}
                <span>· {c.created_at.slice(0, 10)}</span>
              </div>
              <p className="mt-2 text-sm leading-relaxed text-cream-muted">{c.body}</p>
            </li>
          ))}
        </ul>

        <form onSubmit={(e) => void submit(e)} className="space-y-4">
          <p className="text-[11px] uppercase tracking-[0.22em] text-bronze-400">
            {t('masters.leaveComment')}
          </p>
          <input
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder={t('masters.yourName')}
            aria-label={t('masters.yourName')}
            className="w-full border border-bronze-500/20 bg-ember-900/50 px-4 py-3 text-cream outline-none focus:border-bronze-400"
            required
          />
          <textarea
            value={body}
            onChange={(e) => setBody(e.target.value)}
            placeholder={t('masters.yourComment')}
            aria-label={t('masters.yourComment')}
            rows={3}
            className="w-full resize-none border border-bronze-500/20 bg-ember-900/50 px-4 py-3 text-cream outline-none focus:border-bronze-400"
            required
          />
          {error && <p className="text-sm text-red-300">{error}</p>}
          <button
            type="submit"
            disabled={sending}
            className="rounded-[4px] bg-bronze-500 px-6 py-3 text-xs uppercase tracking-[0.2em] text-ember-950 ring-1 ring-inset ring-candle/25 hover:bg-amber-glow disabled:opacity-40"
          >
            {sending ? t('masters.submitting') : t('masters.submit')}
          </button>
        </form>
      </div>
    </motion.div>
  );
}
