import { useCallback, useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { mediaUrl } from '../lib/brand';
import { BrandLogo } from './BrandLogo';
import { LanguageSwitcher } from './LanguageSwitcher';
import { pickZhEn } from '../i18n/localeHelpers';
import {
  adminAddComment,
  adminAddMaster,
  adminBookings,
  adminDeleteComment,
  adminDeletePhoto,
  adminLogin,
  adminLogout,
  adminMasters,
  adminMe,
  adminPatchMaster,
  adminUploadPhoto,
  type DeskBooking,
  type MasterBundle,
} from '../lib/api';

export function AdminPage() {
  const { t, i18n } = useTranslation();
  const lng = i18n.language;
  const [authed, setAuthed] = useState<boolean | null>(null);
  const [password, setPassword] = useState('');
  const [loginError, setLoginError] = useState<string | null>(null);
  const [loggingIn, setLoggingIn] = useState(false);
  const loginInFlight = useRef(false);
  const [tab, setTab] = useState<'bookings' | 'masters'>('bookings');
  const [today, setToday] = useState<DeskBooking[]>([]);
  const [upcoming, setUpcoming] = useState<DeskBooking[]>([]);
  const [todayDate, setTodayDate] = useState('');
  const [bookingError, setBookingError] = useState<string | null>(null);
  const [masters, setMasters] = useState<MasterBundle[]>([]);
  const [loading, setLoading] = useState(false);

  const refreshBookings = useCallback(async () => {
    try {
      const data = await adminBookings();
      setToday(data.today);
      setUpcoming(data.upcoming);
      setTodayDate(data.todayDate);
      setBookingError(null);
    } catch (error) {
      const message = error instanceof Error ? error.message : '';
      if (message.toLowerCase().includes('unauthorized')) {
        setAuthed(false);
        return;
      }
      setBookingError(message || t('admin.empty'));
    }
  }, [t]);

  const refreshMasters = useCallback(async () => {
    const data = await adminMasters();
    setMasters(data.masters);
  }, []);

  const refresh = useCallback(async () => {
    setLoading(true);
    try {
      await Promise.all([refreshBookings(), refreshMasters()]);
    } catch {
      setAuthed(false);
    } finally {
      setLoading(false);
    }
  }, [refreshBookings, refreshMasters]);

  useEffect(() => {
    adminMe()
      .then(async (r) => {
        setAuthed(r.authenticated);
        if (r.authenticated) await refresh();
      })
      .catch(() => setAuthed(false));
  }, [refresh]);

  const onLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    // One request at a time: a double click must not burn two of the limited login attempts.
    if (loginInFlight.current) return;
    loginInFlight.current = true;
    setLoginError(null);
    setLoggingIn(true);
    try {
      await adminLogin(password);
      setAuthed(true);
      setPassword('');
      await refresh();
    } catch (error) {
      const message = error instanceof Error ? error.message : '';
      // A lock-out or a server that is not configured is not a "wrong password": say what is really going on.
      setLoginError(/too many|disabled/i.test(message) ? message : t('admin.loginError'));
    } finally {
      loginInFlight.current = false;
      setLoggingIn(false);
    }
  };

  const onLogout = async () => {
    await adminLogout();
    setAuthed(false);
  };

  if (authed === null) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-ember-950 text-ash">…</div>
    );
  }

  if (!authed) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-ember-950 px-5">
        <form
          onSubmit={(e) => void onLogin(e)}
          className="w-full max-w-sm border border-bronze-500/20 bg-ember-900/80 p-8"
        >
          <div className="mb-8 flex items-center justify-between">
            <div>
              <BrandLogo size="sm" />
              <p className="mt-2 text-xs text-bronze-400">{t('admin.title')}</p>
            </div>
            <LanguageSwitcher iconClassName="text-ash hover:text-candle" />
          </div>
          <label className="block">
            <span className="mb-2 block text-[11px] uppercase tracking-[0.2em] text-bronze-400">
              {t('admin.password')}
            </span>
            <input
              type="password"
              name="password"
              autoComplete="current-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="w-full border border-bronze-500/20 bg-ember-950/60 px-4 py-3 text-cream outline-none focus:border-bronze-400"
              autoFocus
            />
          </label>
          {loginError && <p className="mt-3 text-sm text-red-300">{loginError}</p>}
          <button
            type="submit"
            disabled={loggingIn}
            aria-busy={loggingIn}
            className="mt-6 w-full rounded-[4px] bg-bronze-500 py-3 text-xs uppercase tracking-[0.22em] text-ember-950 ring-1 ring-inset ring-candle/25 hover:bg-amber-glow disabled:cursor-wait disabled:opacity-60"
          >
            {t('admin.login')}
          </button>
          <Link to="/" className="mt-6 block text-center text-xs tracking-wider text-ash hover:text-cream">
            ← J-one Spa
          </Link>
        </form>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-ember-950 text-cream">
      <header className="border-b border-bronze-500/15">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-5 py-5 md:px-8">
          <div>
            <BrandLogo size="sm" />
            <p className="mt-1 text-xs text-bronze-400">{t('admin.title')}</p>
          </div>
          <div className="flex items-center gap-4">
            <LanguageSwitcher iconClassName="text-ash hover:text-candle" />
            <Link to="/" className="text-xs text-ash hover:text-cream">
              Site
            </Link>
            <button
              type="button"
              onClick={() => void onLogout()}
              className="text-xs uppercase tracking-[0.18em] text-bronze-300 hover:text-candle"
            >
              {t('admin.logout')}
            </button>
          </div>
        </div>
      </header>

      <div className="mx-auto max-w-6xl px-5 pt-8 md:px-8">
        <div className="flex gap-2 border-b border-bronze-500/15 pb-0">
          {(['bookings', 'masters'] as const).map((key) => (
            <button
              key={key}
              type="button"
              onClick={() => setTab(key)}
              className={`border-b-2 px-4 py-3 text-xs uppercase tracking-[0.18em] transition-colors ${
                tab === key
                  ? 'border-bronze-400 text-candle'
                  : 'border-transparent text-ash hover:text-cream'
              }`}
            >
              {key === 'bookings' ? t('admin.tabBookings') : t('admin.tabMasters')}
            </button>
          ))}
        </div>
      </div>

      <main className="mx-auto max-w-6xl space-y-12 px-5 py-10 md:px-8">
        {tab === 'bookings' && (
          <>
            <p className="border border-bronze-500/20 bg-ember-900/50 px-4 py-3 text-sm text-ash">
              {t('admin.readOnly')}
            </p>
            {bookingError ? (
              <p className="border border-red-400/30 bg-red-950/40 px-4 py-3 text-sm text-red-200">{bookingError}</p>
            ) : null}
            <section>
              <div className="mb-5 flex items-end justify-between gap-4">
                <div>
                  <h2 className="font-display text-2xl md:text-3xl">{t('admin.today')}</h2>
                  <p className="mt-1 text-sm text-ash">{todayDate}</p>
                </div>
                <button
                  type="button"
                  onClick={() => void refresh()}
                  className="text-xs uppercase tracking-[0.18em] text-bronze-400 hover:text-candle"
                  disabled={loading}
                >
                  Refresh
                </button>
              </div>
              <BookingTable bookings={today} empty={t('admin.empty')} t={t} />
            </section>
            <section>
              <h2 className="mb-5 font-display text-2xl md:text-3xl">{t('admin.upcoming')}</h2>
              <BookingTable bookings={upcoming} empty={t('admin.empty')} t={t} />
            </section>
          </>
        )}

        {tab === 'masters' && (
          <MastersAdmin
            masters={masters}
            lng={lng}
            t={t}
            onRefresh={() => void refreshMasters()}
          />
        )}
      </main>
    </div>
  );
}

function BookingTable({
  bookings,
  empty,
  t,
}: {
  bookings: DeskBooking[];
  empty: string;
  t: (k: string) => string;
}) {
  if (bookings.length === 0) {
    return (
      <p className="border border-bronze-500/10 bg-ember-900/40 px-5 py-10 text-center text-ash">
        {empty}
      </p>
    );
  }

  const statusLabel = (status: DeskBooking['status']) => {
    if (status === 'confirmed') return t('admin.confirmed');
    if (status === 'completed') return t('admin.completed');
    if (status === 'cancelled') return t('admin.cancelled');
    return t('admin.pending');
  };

  return (
    <div className="overflow-x-auto border border-bronze-500/15">
      <table className="w-full min-w-[860px] text-left text-sm">
        <thead className="bg-ember-900/80 text-[10px] uppercase tracking-[0.18em] text-bronze-400">
          <tr>
            <th className="px-4 py-3 font-normal">{t('admin.date')}</th>
            <th className="px-4 py-3 font-normal">{t('admin.time')}</th>
            <th className="px-4 py-3 font-normal">{t('admin.duration')}</th>
            <th className="px-4 py-3 font-normal">{t('admin.master')}</th>
            <th className="px-4 py-3 font-normal">{t('admin.name')}</th>
            <th className="px-4 py-3 font-normal">{t('admin.phone')}</th>
            <th className="px-4 py-3 font-normal">{t('admin.source')}</th>
            <th className="px-4 py-3 font-normal">{t('admin.ref')}</th>
            <th className="px-4 py-3 font-normal">{t('admin.status')}</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-bronze-500/10">
          {bookings.map((booking) => (
            <tr key={booking.id} className="bg-ember-900/30">
              <td className="px-4 py-3 whitespace-nowrap">{booking.date}</td>
              <td className="px-4 py-3 whitespace-nowrap">{booking.start_time}</td>
              <td className="px-4 py-3 whitespace-nowrap">{booking.duration}m</td>
              <td className="px-4 py-3 whitespace-nowrap">{booking.staff_name}</td>
              <td className="px-4 py-3">{booking.name}</td>
              <td className="px-4 py-3 whitespace-nowrap">{booking.phone}</td>
              <td className="px-4 py-3 whitespace-nowrap text-xs">
                {booking.source === 'website' ? t('admin.sourceWebsite') : t('admin.sourceDesk')}
              </td>
              <td className="px-4 py-3 font-mono text-xs text-candle">{booking.ref}</td>
              <td className="px-4 py-3 text-xs">{statusLabel(booking.status)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function MastersAdmin({
  masters,
  lng,
  t,
  onRefresh,
}: {
  masters: MasterBundle[];
  lng: string;
  t: (k: string) => string;
  onRefresh: () => void;
}) {
  const [newSlug, setNewSlug] = useState('');
  const [newEn, setNewEn] = useState('');
  const [newZh, setNewZh] = useState('');
  const [commentDrafts, setCommentDrafts] = useState<Record<number, string>>({});

  const addMaster = async (e: React.FormEvent) => {
    e.preventDefault();
    await adminAddMaster({
      slug: newSlug.trim().toLowerCase().replace(/\s+/g, '-'),
      name_en: newEn.trim(),
      name_zh: newZh.trim(),
      title_en: 'Master',
      title_zh: '師傅',
    });
    setNewSlug('');
    setNewEn('');
    setNewZh('');
    onRefresh();
  };

  return (
    <div className="space-y-12">
      <form
        onSubmit={(e) => void addMaster(e)}
        className="grid gap-3 border border-bronze-500/15 bg-ember-900/40 p-5 sm:grid-cols-4"
      >
        <p className="sm:col-span-4 text-[11px] uppercase tracking-[0.2em] text-bronze-400">
          {t('admin.addMaster')}
        </p>
        <input
          value={newSlug}
          onChange={(e) => setNewSlug(e.target.value)}
          placeholder="slug (e.g. max)"
          className="border border-bronze-500/20 bg-ember-950/50 px-3 py-2 text-sm outline-none focus:border-bronze-400"
          required
        />
        <input
          value={newEn}
          onChange={(e) => setNewEn(e.target.value)}
          placeholder="Name EN"
          className="border border-bronze-500/20 bg-ember-950/50 px-3 py-2 text-sm outline-none focus:border-bronze-400"
          required
        />
        <input
          value={newZh}
          onChange={(e) => setNewZh(e.target.value)}
          placeholder="姓名 繁"
          className="border border-bronze-500/20 bg-ember-950/50 px-3 py-2 text-sm outline-none focus:border-bronze-400"
          required
        />
        <button
          type="submit"
          className="rounded-[4px] bg-bronze-500 px-4 py-2 text-xs uppercase tracking-[0.18em] text-ember-950 ring-1 ring-inset ring-candle/25 hover:bg-amber-glow"
        >
          {t('admin.addMaster')}
        </button>
      </form>

      {masters.map((bundle) => {
        const m = bundle.master;
        return (
          <article key={m.id} className="border border-bronze-500/15 bg-ember-900/30 p-5 md:p-8">
            <div className="flex flex-wrap items-start justify-between gap-4">
              <div className="flex gap-4">
                {m.avatar_url && (
                  <img
                    src={mediaUrl(m.avatar_url)}
                    alt=""
                    className="warm-grade h-20 w-16 object-cover"
                  />
                )}
                <div>
                  <h3 className="font-display text-2xl">
                    {pickZhEn(m.name_zh, m.name_en, lng)}
                  </h3>
                  <p className="text-xs text-ash">
                    {pickZhEn(m.title_zh, m.title_en, lng)} · {m.slug}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() =>
                  void adminPatchMaster(m.id, { active: m.active ? 0 : 1 }).then(onRefresh)
                }
                className="text-xs uppercase tracking-[0.18em] text-bronze-300 hover:text-candle"
              >
                {m.active ? t('admin.hide') : t('admin.show')}
              </button>
            </div>

            <div className="mt-6">
              <p className="mb-3 text-[11px] uppercase tracking-[0.2em] text-bronze-400">
                {t('admin.uploadPhoto')}
              </p>
              <input
                type="file"
                accept="image/*"
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  if (!file) return;
                  void adminUploadPhoto(m.id, file).then(onRefresh);
                  e.target.value = '';
                }}
                className="text-sm text-ash file:mr-3 file:rounded-[4px] file:border-0 file:bg-bronze-500/30 file:px-4 file:py-2 file:text-xs file:uppercase file:tracking-wider file:text-candle"
              />
              <div className="mt-4 grid grid-cols-3 gap-2 sm:grid-cols-5">
                {bundle.photos.map((p) => (
                  <div key={p.id} className="group relative aspect-[3/4] overflow-hidden">
                    <img src={mediaUrl(p.url)} alt="" className="warm-grade h-full w-full object-cover" />
                    <button
                      type="button"
                      onClick={() => void adminDeletePhoto(p.id).then(onRefresh)}
                      className="absolute inset-x-0 bottom-0 bg-ember-950/80 py-1 text-[9px] uppercase tracking-wider text-red-300 opacity-0 transition-opacity group-hover:opacity-100"
                    >
                      {t('admin.deletePhoto')}
                    </button>
                  </div>
                ))}
              </div>
            </div>

            <div className="mt-8 border-t border-bronze-500/10 pt-6">
              <p className="mb-3 text-[11px] uppercase tracking-[0.2em] text-bronze-400">
                {t('masters.comments')}
              </p>
              <ul className="mb-4 space-y-3">
                {bundle.comments.map((c) => (
                  <li
                    key={c.id}
                    className="flex items-start justify-between gap-4 border-l border-bronze-500/25 pl-3 text-sm"
                  >
                    <div>
                      <span className="text-cream-muted">{c.author_name}</span>
                      {c.is_admin ? (
                        <span className="ml-2 text-[9px] text-bronze-400">
                          {t('masters.adminBadge')}
                        </span>
                      ) : null}
                      <p className="mt-1 text-ash">{c.body}</p>
                    </div>
                    <button
                      type="button"
                      onClick={() => void adminDeleteComment(c.id).then(onRefresh)}
                      className="shrink-0 text-[10px] uppercase tracking-wider text-ash hover:text-red-300"
                    >
                      {t('admin.deleteComment')}
                    </button>
                  </li>
                ))}
              </ul>
              <div className="flex flex-col gap-2 sm:flex-row">
                <input
                  value={commentDrafts[m.id] || ''}
                  onChange={(e) =>
                    setCommentDrafts((d) => ({ ...d, [m.id]: e.target.value }))
                  }
                  placeholder={t('admin.commentBody')}
                  className="flex-1 border border-bronze-500/20 bg-ember-950/50 px-3 py-2 text-sm outline-none focus:border-bronze-400"
                />
                <button
                  type="button"
                  onClick={() => {
                    const body = (commentDrafts[m.id] || '').trim();
                    if (!body) return;
                    void adminAddComment(m.id, body).then(() => {
                      setCommentDrafts((d) => ({ ...d, [m.id]: '' }));
                      onRefresh();
                    });
                  }}
                  className="rounded-[4px] bg-bronze-500/90 px-5 py-2 text-xs uppercase tracking-[0.18em] text-ember-950 ring-1 ring-inset ring-candle/25 hover:bg-amber-glow"
                >
                  {t('admin.addComment')}
                </button>
              </div>
            </div>
          </article>
        );
      })}
    </div>
  );
}
