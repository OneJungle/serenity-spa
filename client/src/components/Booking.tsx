import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { AnimatePresence, motion } from 'framer-motion';
import { PRICES } from '../lib/brand';
import { isChineseLocale } from '../i18n/languages';
import { MathChallenge } from './MathChallenge';
import { Turnstile } from './Turnstile';
import {
  createWebsiteBooking,
  fetchWebsiteFullDates,
  fetchWebsiteSlots,
  fetchWebsiteStaff,
  isValidEmail,
  type WebsiteBooking,
  type WebsiteStaff,
} from '../lib/website-booking';
import { WEBSITE_BOOKING_ENABLED } from '../lib/featureFlags';
import { BookingComingSoon } from './BookingComingSoon';

type Step = 1 | 2 | 3 | 4 | 5 | 6;

const WEEKDAYS_EN = ['Su', 'Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa'];
const WEEKDAYS_ZH = ['日', '一', '二', '三', '四', '五', '六'];
const MONTHS_EN = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
];
const MONTHS_ZH = [
  '一月',
  '二月',
  '三月',
  '四月',
  '五月',
  '六月',
  '七月',
  '八月',
  '九月',
  '十月',
  '十一月',
  '十二月',
];

const PREF_MASTER_KEY = 'onejspa-pref-master';

function pad(n: number) {
  return String(n).padStart(2, '0');
}

function toISODate(y: number, m: number, d: number) {
  return `${y}-${pad(m)}-${pad(d)}`;
}

function todayISO() {
  const now = new Date(Date.now() + 8 * 60 * 60 * 1000);
  return now.toISOString().slice(0, 10);
}

export function Booking() {
  if (!WEBSITE_BOOKING_ENABLED) return <BookingComingSoon />;
  return <BookingFlow />;
}

function BookingFlow() {
  const { t, i18n } = useTranslation();
  const isZh = isChineseLocale(i18n.language);

  const [step, setStep] = useState<Step>(1);
  const [duration, setDuration] = useState<60 | 90 | null>(null);
  const [staffId, setStaffId] = useState<string | null>(null);
  const [staff, setStaff] = useState<WebsiteStaff[]>([]);
  const [staffError, setStaffError] = useState<string | null>(null);
  const [loadingMasters, setLoadingMasters] = useState(false);
  const [date, setDate] = useState<string | null>(null);
  const [time, setTime] = useState<string | null>(null);
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [turnstileToken, setTurnstileToken] = useState('');
  const [challengeId, setChallengeId] = useState('');
  const [mathAnswer, setMathAnswer] = useState('');
  const [challengeNonce, setChallengeNonce] = useState(0);
  const [notes, setNotes] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const submitInFlight = useRef(false);
  const [error, setError] = useState<string | null>(null);
  const [booking, setBooking] = useState<WebsiteBooking | null>(null);

  const now = new Date();
  const [viewYear, setViewYear] = useState(now.getFullYear());
  const [viewMonth, setViewMonth] = useState(now.getMonth() + 1);
  const [fullDates, setFullDates] = useState<string[]>([]);
  const [slots, setSlots] = useState<string[]>([]);
  const [loadingMonth, setLoadingMonth] = useState(false);
  const [loadingSlots, setLoadingSlots] = useState(false);

  useEffect(() => {
    const pref = sessionStorage.getItem('ember-pref-duration');
    if (pref === '60' || pref === '90') {
      setDuration(Number(pref) as 60 | 90);
      sessionStorage.removeItem('ember-pref-duration');
    }
  }, []);

  useEffect(() => {
    if (!duration) {
      setStaff([]);
      return;
    }
    let cancelled = false;
    setLoadingMasters(true);
    setStaffError(null);
    fetchWebsiteStaff(duration)
      .then((rows) => {
        if (cancelled) return;
        setStaff(rows);
        setStaffId((current) => (current && rows.some((row) => row.id === current) ? current : null));
      })
      .catch((err: unknown) => {
        if (cancelled) return;
        setStaff([]);
        setStaffError(err instanceof Error ? err.message : t('booking.errorGeneric'));
      })
      .finally(() => {
        if (!cancelled) setLoadingMasters(false);
      });
    return () => {
      cancelled = true;
    };
  }, [duration, t]);

  const selectedStaff = useMemo(
    () => staff.find((member) => member.id === staffId) ?? null,
    [staff, staffId],
  );

  const loadMonth = useCallback(async () => {
    if (!staffId || !duration) return;
    setLoadingMonth(true);
    try {
      setFullDates(await fetchWebsiteFullDates(duration, staffId, viewYear, viewMonth));
    } catch {
      setFullDates([]);
    } finally {
      setLoadingMonth(false);
    }
  }, [viewYear, viewMonth, staffId, duration]);

  useEffect(() => {
    if (step >= 3 && staffId) void loadMonth();
  }, [step, loadMonth, staffId]);

  useEffect(() => {
    if (!date || !staffId || !duration || step < 4) return;
    let cancelled = false;
    setLoadingSlots(true);
    fetchWebsiteSlots(duration, date, staffId)
      .then((times) => {
        if (!cancelled) setSlots(times);
      })
      .catch(() => {
        if (!cancelled) setSlots([]);
      })
      .finally(() => {
        if (!cancelled) setLoadingSlots(false);
      });
    return () => {
      cancelled = true;
    };
  }, [date, staffId, duration, step]);

  const calendarDays = useMemo(() => {
    const first = new Date(viewYear, viewMonth - 1, 1);
    const startPad = first.getDay();
    const daysInMonth = new Date(viewYear, viewMonth, 0).getDate();
    const cells: ({ day: number; iso: string } | null)[] = [];
    for (let i = 0; i < startPad; i++) cells.push(null);
    for (let d = 1; d <= daysInMonth; d++) {
      cells.push({ day: d, iso: toISODate(viewYear, viewMonth, d) });
    }
    return cells;
  }, [viewYear, viewMonth]);

  const weekdays = isZh ? WEEKDAYS_ZH : WEEKDAYS_EN;
  const monthLabel = isZh
    ? `${viewYear}年 ${MONTHS_ZH[viewMonth - 1]}`
    : `${MONTHS_EN[viewMonth - 1]} ${viewYear}`;

  const stepLabels = [
    t('booking.steps.duration'),
    t('booking.steps.master'),
    t('booking.steps.date'),
    t('booking.steps.time'),
    t('booking.steps.details'),
    t('booking.steps.confirm'),
  ];

  const prevMonth = () => {
    if (viewMonth === 1) {
      setViewMonth(12);
      setViewYear((y) => y - 1);
    } else setViewMonth((m) => m - 1);
  };

  const nextMonth = () => {
    if (viewMonth === 12) {
      setViewMonth(1);
      setViewYear((y) => y + 1);
    } else setViewMonth((m) => m + 1);
  };

  const canGoPrevMonth = () => {
    const today = todayISO();
    const [ty, tm] = today.split('-').map(Number);
    return viewYear > ty || (viewYear === ty && viewMonth > tm);
  };

  const turnstileSiteKey = import.meta.env.VITE_TURNSTILE_SITE_KEY as string | undefined;
  const rememberChallenge = useCallback((id: string) => setChallengeId(id), []);

  const refreshChallenge = () => {
    setMathAnswer('');
    setChallengeId('');
    setChallengeNonce((current) => current + 1);
  };

  const submit = async () => {
    // A double click (or a repeated Enter) must create one booking, not two holds and two e-mails.
    if (submitInFlight.current) return;
    if (!duration || !date || !time || !staffId || !name.trim() || !phone.trim() || !isValidEmail(email)) return;
    if (!challengeId || !/^\d{1,2}$/.test(mathAnswer)) return;
    if (turnstileSiteKey && !turnstileToken) {
      setError(t('booking.turnstile'));
      return;
    }
    submitInFlight.current = true;
    setSubmitting(true);
    setError(null);
    try {
      const created = await createWebsiteBooking({
        name: name.trim(),
        phone: phone.trim(),
        email: email.trim(),
        date,
        startTime: time,
        duration,
        staffId,
        notes: notes.trim(),
        turnstileToken,
        locale: i18n.language,
        challengeId,
        answer: mathAnswer,
      });
      setBooking(created);
      setStep(6);
    } catch (e) {
      const message = e instanceof Error ? e.message : '';
      if (message.includes('wrong answer')) setError(t('booking.mathWrong'));
      else if (message.includes('slot taken')) setError(t('booking.slotTaken'));
      else if (message.includes('email limit')) setError(t('booking.emailLimit'));
      else if (message.includes('rate limit')) setError(t('booking.rateLimit'));
      else if (message.includes('invalid email')) setError(t('booking.emailInvalid'));
      else if (message.includes('turnstile')) setError(t('booking.turnstile'));
      else setError(t('booking.errorGeneric'));
      refreshChallenge();
    } finally {
      submitInFlight.current = false;
      setSubmitting(false);
    }
  };

  const reset = () => {
    setStep(1);
    setDuration(null);
    setStaffId(null);
    setDate(null);
    setTime(null);
    setName('');
    setPhone('');
    setEmail('');
    setTurnstileToken('');
    setMathAnswer('');
    setChallengeId('');
    setChallengeNonce((current) => current + 1);
    setNotes('');
    setBooking(null);
    setError(null);
  };

  const summaryMasterName = selectedStaff?.name ?? booking?.staffName ?? null;

  return (
    <section id="booking" className="relative scroll-mt-24 py-28 md:py-40">
      <div data-stage className="section-stage mx-auto max-w-3xl px-5 md:px-8">
        <div className="mb-12 text-center md:mb-16">
          <p data-reveal className="mb-4 text-[11px] uppercase tracking-[0.3em] text-bronze-400">
            {t('booking.eyebrow')}
          </p>
          <h2 data-reveal className="font-display text-4xl text-cream md:text-6xl">{t('booking.title')}</h2>
          <p data-reveal className="mx-auto mt-5 max-w-md text-cream-muted">{t('booking.subtitle')}</p>
        </div>

        <ol className="mb-10 flex flex-wrap items-center justify-center gap-2 md:mb-14 md:gap-3">
          {stepLabels.map((label, i) => {
            const n = (i + 1) as Step;
            const active = step === n;
            const done = step > n;
            return (
              <li key={label} className="flex items-center gap-2 md:gap-3">
                <span
                  className={`flex h-7 w-7 items-center justify-center rounded-full text-[10px] tracking-wider ${
                    active
                      ? 'bg-bronze-500 text-ember-950'
                      : done
                        ? 'bg-bronze-500/30 text-candle'
                        : 'bg-ember-800 text-ash'
                  }`}
                >
                  {n}
                </span>
                <span
                  className={`hidden text-[10px] uppercase tracking-[0.18em] sm:inline ${
                    active ? 'text-candle' : 'text-ash'
                  }`}
                >
                  {label}
                </span>
                {i < stepLabels.length - 1 && (
                  <span className="mx-1 hidden h-px w-4 bg-bronze-500/30 sm:block md:w-8" />
                )}
              </li>
            );
          })}
        </ol>

        <div className="rounded-md border border-bronze-500/15 bg-ember-900 p-5 shadow-wood-sm md:p-10">
          <AnimatePresence mode="wait">
            {step === 1 && (
              <motion.div
                key="s1"
                initial={{ opacity: 0, y: 16 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -12 }}
                transition={{ duration: 0.5, ease: [0.22, 1, 0.36, 1] }}
                className="grid gap-4 sm:grid-cols-2"
              >
                {([60, 90] as const).map((d) => (
                  <button
                    key={d}
                    type="button"
                    onClick={() => {
                      setDuration(d);
                      setTime(null);
                      setDate(null);
                      setStep(2);
                    }}
                    className={`group relative overflow-hidden border p-6 text-left transition-all duration-500 md:p-8 ${
                      duration === d
                        ? 'border-bronze-400 bg-bronze-500/10'
                        : 'border-bronze-500/20 hover:border-bronze-400/50'
                    }`}
                  >
                    <p className="text-[11px] uppercase tracking-[0.22em] text-bronze-400">
                      {d === 60 ? t('booking.duration60') : t('booking.duration90')}
                    </p>
                    <p className="mt-3 font-display text-4xl text-cream">
                      {d === 60 ? t('booking.price60') : t('booking.price90')}
                    </p>
                    <p className="mt-3 text-sm text-ash">
                      {d === 60 ? t('booking.duration60Desc') : t('booking.duration90Desc')}
                    </p>
                  </button>
                ))}
              </motion.div>
            )}

            {step === 2 && (
              <motion.div
                key="s2"
                initial={{ opacity: 0, y: 16 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -12 }}
                transition={{ duration: 0.5, ease: [0.22, 1, 0.36, 1] }}
              >
                <p className="mb-6 text-center text-sm text-cream-muted">
                  {t('booking.selectMaster')}
                </p>

                {loadingMasters ? (
                  <p className="py-12 text-center text-ash">{t('booking.loading')}</p>
                ) : staff.length === 0 ? (
                  <p className="py-12 text-center text-ash">{t('booking.noMasters')}</p>
                ) : (
                  <ul className="space-y-3">
                    {staff.map((member) => {
                      const selected = staffId === member.id;
                      return (
                        <li key={member.id}>
                          <button
                            type="button"
                            onClick={() => {
                              setStaffId(member.id);
                              setDate(null);
                              setTime(null);
                              setStep(3);
                            }}
                            className={`flex w-full items-center gap-4 border p-4 text-left transition-all duration-500 ${
                              selected
                                ? 'border-bronze-400 bg-bronze-500/10'
                                : 'border-bronze-500/20 hover:border-bronze-400/50'
                            }`}
                          >
                            <span className="flex h-16 w-14 items-center justify-center border border-bronze-500/20 bg-ember-950/60 font-display text-xl text-bronze-400">
                              {member.name.charAt(0)}
                            </span>
                            <p className="font-display text-2xl text-cream">{member.name}</p>
                          </button>
                        </li>
                      );
                    })}
                  </ul>
                )}
                {staffError ? <p className="mt-4 text-center text-sm text-red-300/90">{staffError}</p> : null}

                <div className="mt-8 flex justify-between">
                  <button
                    type="button"
                    onClick={() => setStep(1)}
                    className="text-xs uppercase tracking-[0.2em] text-ash hover:text-cream"
                  >
                    {t('booking.back')}
                  </button>
                </div>
              </motion.div>
            )}

            {step === 3 && (
              <motion.div
                key="s3"
                initial={{ opacity: 0, y: 16 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -12 }}
                transition={{ duration: 0.5, ease: [0.22, 1, 0.36, 1] }}
              >
                {selectedStaff && (
                  <p className="mb-4 text-center text-sm text-cream-muted">
                    {selectedStaff.name} · {duration} {t('services.min')}
                  </p>
                )}

                <div className="mb-6 flex items-center justify-between">
                  <button
                    type="button"
                    onClick={prevMonth}
                    disabled={!canGoPrevMonth()}
                    className="px-3 py-2 text-bronze-300 disabled:opacity-30"
                    aria-label="Previous month"
                  >
                    ‹
                  </button>
                  <p className="font-display text-xl text-cream">{monthLabel}</p>
                  <button
                    type="button"
                    onClick={nextMonth}
                    className="px-3 py-2 text-bronze-300"
                    aria-label="Next month"
                  >
                    ›
                  </button>
                </div>

                <div className="grid grid-cols-7 gap-1 text-center text-[10px] uppercase tracking-wider text-ash">
                  {weekdays.map((d) => (
                    <div key={d} className="py-2">
                      {d}
                    </div>
                  ))}
                </div>

                <div className="grid grid-cols-7 gap-1">
                  {calendarDays.map((cell, i) => {
                    if (!cell) return <div key={`e-${i}`} />;
                    const isPast = cell.iso < todayISO();
                    const isFull = fullDates.includes(cell.iso);
                    const disabled = isPast || isFull;
                    const selected = date === cell.iso;
                    return (
                      <button
                        key={cell.iso}
                        type="button"
                        disabled={disabled || loadingMonth}
                        onClick={() => {
                          setDate(cell.iso);
                          setTime(null);
                          setStep(4);
                        }}
                        className={`relative aspect-square rounded-sm text-sm transition-all duration-300 ${
                          selected
                            ? 'bg-bronze-500 text-ember-950'
                            : disabled
                              ? 'cursor-not-allowed text-ash/40 line-through'
                              : 'text-cream hover:bg-bronze-500/20'
                        }`}
                        aria-label={cell.iso}
                      >
                        {cell.day}
                        {isFull && !isPast && (
                          <span className="absolute bottom-1 left-1/2 h-1 w-1 -translate-x-1/2 rounded-full bg-bronze-500/60" />
                        )}
                      </button>
                    );
                  })}
                </div>

                <div className="mt-8 flex justify-between">
                  <button
                    type="button"
                    onClick={() => setStep(2)}
                    className="text-xs uppercase tracking-[0.2em] text-ash hover:text-cream"
                  >
                    {t('booking.back')}
                  </button>
                </div>
              </motion.div>
            )}

            {step === 4 && (
              <motion.div
                key="s4"
                initial={{ opacity: 0, y: 16 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -12 }}
                transition={{ duration: 0.5, ease: [0.22, 1, 0.36, 1] }}
              >
                <p className="mb-6 text-center text-sm text-cream-muted">
                  {selectedStaff ? `${selectedStaff.name} · ` : ''}
                  {date} · {duration} {t('services.min')}
                </p>

                {loadingSlots ? (
                  <p className="py-12 text-center text-ash">{t('booking.loading')}</p>
                ) : slots.length === 0 ? (
                  <p className="py-12 text-center text-ash">{t('booking.noSlots')}</p>
                ) : (
                  <div className="grid grid-cols-3 gap-2 sm:grid-cols-4 md:grid-cols-5">
                    {slots.map((slot) => {
                      const selected = time === slot;
                      return (
                        <button
                          key={slot}
                          type="button"
                          onClick={() => {
                            setTime(slot);
                            setStep(5);
                          }}
                          className={`rounded-sm border py-3 text-sm transition-all duration-300 ${
                            selected
                              ? 'border-bronze-400 bg-bronze-500/20 text-candle'
                              : 'border-bronze-500/20 text-cream hover:border-bronze-400/50'
                          }`}
                        >
                          {slot}
                        </button>
                      );
                    })}
                  </div>
                )}

                <div className="mt-8 flex justify-between">
                  <button
                    type="button"
                    onClick={() => setStep(3)}
                    className="text-xs uppercase tracking-[0.2em] text-ash hover:text-cream"
                  >
                    {t('booking.back')}
                  </button>
                </div>
              </motion.div>
            )}

            {step === 5 && (
              <motion.div
                key="s5"
                initial={{ opacity: 0, y: 16 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -12 }}
                transition={{ duration: 0.5, ease: [0.22, 1, 0.36, 1] }}
                className="space-y-5"
              >
                <div className="rounded-sm border border-bronze-500/15 bg-ember-950/40 p-4 text-sm text-cream-muted">
                  <p>
                    {summaryMasterName ? `${summaryMasterName} · ` : ''}
                    {date} · {time} · {duration} {t('services.min')} · HK$
                    {duration ? PRICES[duration] : ''}
                  </p>
                </div>

                <label className="block">
                  <span className="mb-2 block text-[11px] uppercase tracking-[0.2em] text-bronze-400">
                    {t('booking.name')}
                  </span>
                  <input
                    required
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder={t('booking.namePlaceholder')}
                    className="w-full border border-bronze-500/20 bg-ember-950/50 px-4 py-3 text-cream outline-none transition-colors placeholder:text-ash/50 focus:border-bronze-400"
                    autoComplete="name"
                  />
                </label>

                <label className="block">
                  <span className="mb-2 block text-[11px] uppercase tracking-[0.2em] text-bronze-400">
                    {t('booking.phone')}
                  </span>
                  <input
                    required
                    type="tel"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    placeholder={t('booking.phonePlaceholder')}
                    className="w-full border border-bronze-500/20 bg-ember-950/50 px-4 py-3 text-cream outline-none transition-colors placeholder:text-ash/50 focus:border-bronze-400"
                    autoComplete="tel"
                  />
                </label>

                <label className="block">
                  <span className="mb-2 block text-[11px] uppercase tracking-[0.2em] text-bronze-400">
                    {t('booking.email')}
                  </span>
                  <input
                    required
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder={t('booking.emailPlaceholder')}
                    className="w-full border border-bronze-500/20 bg-ember-950/50 px-4 py-3 text-cream outline-none transition-colors placeholder:text-ash/50 focus:border-bronze-400"
                    autoComplete="email"
                  />
                </label>

                <p className="text-sm text-ash">{t('booking.holdNote')}</p>

                <MathChallenge
                  nonce={challengeNonce}
                  answer={mathAnswer}
                  onAnswer={setMathAnswer}
                  onChallenge={rememberChallenge}
                  prompt={t('booking.mathPrompt')}
                  placeholder={t('booking.mathPlaceholder')}
                  unavailable={t('booking.mathUnavailable')}
                />

                {turnstileSiteKey ? <Turnstile siteKey={turnstileSiteKey} onToken={setTurnstileToken} /> : null}

                <label className="block">
                  <span className="mb-2 block text-[11px] uppercase tracking-[0.2em] text-bronze-400">
                    {t('booking.notes')}
                  </span>
                  <textarea
                    value={notes}
                    onChange={(e) => setNotes(e.target.value)}
                    placeholder={t('booking.notesPlaceholder')}
                    rows={3}
                    className="w-full resize-none border border-bronze-500/20 bg-ember-950/50 px-4 py-3 text-cream outline-none transition-colors placeholder:text-ash/50 focus:border-bronze-400"
                  />
                </label>

                {error && <p className="text-sm text-red-300/90">{error}</p>}

                <div className="flex items-center justify-between gap-4 pt-2">
                  <button
                    type="button"
                    onClick={() => setStep(4)}
                    className="text-xs uppercase tracking-[0.2em] text-ash hover:text-cream"
                  >
                    {t('booking.back')}
                  </button>
                  <button
                    type="button"
                    disabled={
                      submitting ||
                      !name.trim() ||
                      !phone.trim() ||
                      !isValidEmail(email) ||
                      !challengeId ||
                      !/^\d{1,2}$/.test(mathAnswer) ||
                      Boolean(turnstileSiteKey && !turnstileToken)
                    }
                    onClick={() => void submit()}
                    className="rounded-[4px] bg-bronze-500 px-7 py-3 text-xs uppercase tracking-[0.22em] text-ember-950 ring-1 ring-inset ring-candle/25 transition-all hover:bg-amber-glow disabled:opacity-40"
                  >
                    {submitting ? t('booking.submitting') : t('booking.submit')}
                  </button>
                </div>
              </motion.div>
            )}

            {step === 6 && booking && (
              <motion.div
                key="s6"
                initial={{ opacity: 0, y: 16 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.7, ease: [0.22, 1, 0.36, 1] }}
                className="text-center"
              >
                <div className="mx-auto mb-6 h-px w-16 bg-bronze-500/50" />
                <h3 className="font-display text-3xl text-cream md:text-4xl">
                  {t('booking.successTitle')}
                </h3>
                <p className="mx-auto mt-4 max-w-md text-cream-muted">{t('booking.successBody')}</p>

                <div className="mx-auto mt-10 max-w-sm border border-bronze-500/20 bg-ember-950/50 p-6">
                  <p className="text-[11px] uppercase tracking-[0.25em] text-bronze-400">
                    {t('booking.reference')}
                  </p>
                  <p className="mt-3 font-display text-2xl tracking-wider text-candle md:text-3xl">
                    {booking.id.slice(0, 8).toUpperCase()}
                  </p>
                  <div className="divider-ember my-5" />
                  <dl className="space-y-2 text-left text-sm text-cream-muted">
                    <div className="flex justify-between gap-4">
                      <dt>{t('booking.master')}</dt>
                      <dd className="text-cream">{booking.staffName}</dd>
                    </div>
                    <div className="flex justify-between gap-4">
                      <dt>{t('booking.date')}</dt>
                      <dd className="text-cream">{booking.date}</dd>
                    </div>
                    <div className="flex justify-between gap-4">
                      <dt>{t('booking.time')}</dt>
                      <dd className="text-cream">{booking.startTime}</dd>
                    </div>
                    <div className="flex justify-between gap-4">
                      <dt>{t('booking.duration')}</dt>
                      <dd className="text-cream">
                        {booking.duration} {t('services.min')}
                      </dd>
                    </div>
                    <div className="flex justify-between gap-4">
                      <dt>{t('booking.name')}</dt>
                      <dd className="text-cream">{booking.name}</dd>
                    </div>
                    <div className="flex justify-between gap-4">
                      <dt>{t('booking.email')}</dt>
                      <dd className="text-cream">{booking.email}</dd>
                    </div>
                  </dl>
                </div>
                {booking.confirmUrl ? (
                  <a href={booking.confirmUrl} className="mt-6 inline-block text-sm text-candle underline">
                    {booking.confirmUrl}
                  </a>
                ) : null}

                <button
                  type="button"
                  onClick={reset}
                  className="mt-10 text-xs uppercase tracking-[0.22em] text-bronze-300 hover:text-candle"
                >
                  {t('booking.bookAnother')}
                </button>
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </div>
    </section>
  );
}

export function preferMasterForBooking(masterId: number) {
  sessionStorage.setItem(PREF_MASTER_KEY, String(masterId));
}
