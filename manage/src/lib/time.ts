import type { DayKey, WeeklySchedule } from './types'

export const TZ = 'Asia/Hong_Kong'
export const OPEN_MIN = 12 * 60
export const CLOSE_MIN = 22 * 60

const DAY_KEYS: DayKey[] = ['sun', 'mon', 'tue', 'wed', 'thu', 'fri', 'sat']

export function todayHkt(now = new Date()): string {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: TZ,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(now)
}

export function addDays(date: string, days: number): string {
  const [y, m, d] = date.split('-').map(Number)
  const utc = new Date(Date.UTC(y, m - 1, d + days))
  return utc.toISOString().slice(0, 10)
}

export function weekdayKey(date: string): DayKey {
  const [y, m, d] = date.split('-').map(Number)
  return DAY_KEYS[new Date(Date.UTC(y, m - 1, d)).getUTCDay()]
}

export function hktDate(iso: string | Date): string {
  const value = typeof iso === 'string' ? new Date(iso) : iso
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: TZ,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(value)
}

export function hktMinutes(iso: string | Date): number {
  const value = typeof iso === 'string' ? new Date(iso) : iso
  const parts = new Intl.DateTimeFormat('en-GB', {
    timeZone: TZ,
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
  }).formatToParts(value)
  const hour = Number(parts.find((part) => part.type === 'hour')?.value ?? '0')
  const minute = Number(parts.find((part) => part.type === 'minute')?.value ?? '0')
  return hour * 60 + minute
}

export function formatClock(minutes: number): string {
  const h = Math.floor(minutes / 60)
  const m = minutes % 60
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`
}

export function formatHktTime(iso: string): string {
  return formatClock(hktMinutes(iso))
}

export function mondayOf(date: string): string {
  const [y, m, d] = date.split('-').map(Number)
  const dow = new Date(Date.UTC(y, m - 1, d)).getUTCDay()
  const delta = dow === 0 ? -6 : 1 - dow
  return addDays(date, delta)
}

export function weekDates(date: string): string[] {
  const monday = mondayOf(date)
  return Array.from({ length: 7 }, (_, index) => addDays(monday, index))
}

export function formatMonthDay(date: string): string {
  const [y, m, d] = date.split('-').map(Number)
  return new Intl.DateTimeFormat('zh-HK', {
    timeZone: 'UTC',
    month: 'long',
    day: 'numeric',
  }).format(new Date(Date.UTC(y, m - 1, d)))
}

export function formatWeekLabel(date: string): string {
  const days = weekDates(date)
  return `${formatMonthDay(days[0])} – ${formatMonthDay(days[6])}`
}

export function rosterSubmittedLabel(name: string, weekStart: string, today = todayHkt()): string {
  const current = mondayOf(today)
  const phrase =
    weekStart === addDays(current, 7) ? '下週' : weekStart === current ? '本週' : weekStart === addDays(current, -7) ? '上週' : ''
  return phrase ? `${name} 已提交${phrase}更表` : `${name} 已提交 ${formatWeekLabel(weekStart)} 更表`
}

export function formatYearMonth(date: string): string {
  const [y, m, d] = date.split('-').map(Number)
  return new Intl.DateTimeFormat('zh-HK', {
    timeZone: 'UTC',
    year: 'numeric',
    month: 'long',
  }).format(new Date(Date.UTC(y, m - 1, d)))
}

export function monthWeeks(anchor: string): string[][] {
  const [y, m] = anchor.split('-').map(Number)
  const first = `${String(y).padStart(4, '0')}-${String(m).padStart(2, '0')}-01`
  const lastDay = new Date(Date.UTC(y, m, 0)).getUTCDate()
  const last = `${String(y).padStart(4, '0')}-${String(m).padStart(2, '0')}-${String(lastDay).padStart(2, '0')}`
  const endMonday = mondayOf(last)
  const weeks: string[][] = []
  for (let cursor = mondayOf(first); cursor <= endMonday; cursor = addDays(cursor, 7)) {
    weeks.push(weekDates(cursor))
  }
  return weeks
}

export function shiftMonth(anchor: string, delta: number): string {
  const [y, m] = anchor.split('-').map(Number)
  const utc = new Date(Date.UTC(y, m - 1 + delta, 1))
  return utc.toISOString().slice(0, 10)
}

export function formatDayLabel(date: string): string {
  const [y, m, d] = date.split('-').map(Number)
  return new Intl.DateTimeFormat('zh-HK', {
    timeZone: 'UTC',
    month: 'long',
    day: 'numeric',
    weekday: 'short',
  }).format(new Date(Date.UTC(y, m - 1, d)))
}

export function formatWhen(iso: string): string {
  return `${formatDayLabel(hktDate(iso))} ${formatHktTime(iso)}`
}

export function hktStamp(date: string, time: string): Date {
  return new Date(`${date}T${time}:00+08:00`)
}

export function dayRange(date: string): { start: string; end: string } {
  const start = hktStamp(date, '00:00')
  const end = new Date(start.getTime() + 24 * 60 * 60 * 1000)
  return { start: start.toISOString(), end: end.toISOString() }
}

export function isValidDate(value: string | undefined): value is string {
  return !!value && /^\d{4}-\d{2}-\d{2}$/.test(value) && !Number.isNaN(hktStamp(value, '12:00').getTime())
}

export function shiftFor(schedule: WeeklySchedule, date: string) {
  const shift = schedule[weekdayKey(date)]
  if (!shift?.start || !shift?.end) return null
  return shift
}

export function hkd(price: number): string {
  const amount = new Intl.NumberFormat('en-HK', { maximumFractionDigits: 0 }).format(Math.round(Number(price)))
  return `HK$${amount}`
}

export function monthBounds(anchor: string): { from: string; to: string } {
  const [y, m] = anchor.split('-').map(Number)
  const last = new Date(Date.UTC(y, m, 0)).getUTCDate()
  const month = String(m).padStart(2, '0')
  return { from: `${String(y).padStart(4, '0')}-${month}-01`, to: `${String(y).padStart(4, '0')}-${month}-${String(last).padStart(2, '0')}` }
}

export function formatReportRange(from: string, to: string): string {
  const [fy, fm, fd] = from.split('-').map(Number)
  const [ty, tm, td] = to.split('-').map(Number)
  if (fy === ty && fm === tm) {
    if (fd === td) return `${fd}/${fm}/${fy}`
    return `${fd}–${td}/${fm}/${fy}`
  }
  return `${fd}/${fm}/${fy} – ${td}/${tm}/${ty}`
}
