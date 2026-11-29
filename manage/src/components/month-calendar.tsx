import Link from 'next/link'
import { effectiveSlots, type SlotMap } from '@/lib/shifts'
import { staffTint } from '@/lib/staff-tint'
import { formatMonthDay, formatYearMonth, monthWeeks, shiftMonth, todayHkt } from '@/lib/time'
import type { WeeklySchedule } from '@/lib/types'

const WEEKDAYS = ['星期一', '星期二', '星期三', '星期四', '星期五', '星期六', '星期日']

type Person = {
  id: string
  name: string
  weekly_schedule?: WeeklySchedule
  publishedByWeek?: Record<string, SlotMap>
}

function weekdayIndex(date: string): number {
  const [y, m, d] = date.split('-').map(Number)
  const dow = new Date(Date.UTC(y, m - 1, d)).getUTCDay()
  return dow === 0 ? 6 : dow - 1
}

function nameMark(name: string): string {
  const cleaned = name.replace(/師傅/g, '').trim()
  const first = [...cleaned][0] ?? '?'
  return /[a-z]/i.test(first) ? first.toUpperCase() : first
}

function averageLabel(total: number, days: number): string {
  if (days <= 0 || total <= 0) return '0 單'
  const value = total / days
  if (Number.isInteger(value)) return `${value} 單`
  return `${value < 1 ? value.toFixed(2) : value.toFixed(1)} 單`
}

export function MonthCalendar({
  anchor,
  staff,
  counts,
}: {
  anchor: string
  staff: Person[]
  counts: Record<string, number>
}) {
  const weeks = monthWeeks(anchor)
  const month = anchor.slice(0, 7)
  const today = todayHkt()
  const prev = shiftMonth(anchor, -1)
  const next = shiftMonth(anchor, 1)
  const days = weeks.flat()
  const inMonthDays = days.filter((date) => date.slice(0, 7) === month)

  function working(date: string): Person[] {
    const week = weeks.find((row) => row.includes(date))?.[0] ?? date
    return staff.filter((member) => {
      const published = member.publishedByWeek?.[week] ?? null
      return effectiveSlots({ weekly_schedule: member.weekly_schedule, published }, date).length > 0
    })
  }

  const total = inMonthDays.reduce((sum, date) => sum + (counts[date] ?? 0), 0)
  const busiestCount = inMonthDays.reduce((max, date) => Math.max(max, counts[date] ?? 0), 0)
  const busiestDays = inMonthDays.filter((date) => (counts[date] ?? 0) === busiestCount && busiestCount > 0)
  const busiest =
    busiestDays.length === 0
      ? '未有預約'
      : `${busiestDays.slice(0, 2).map((date) => formatMonthDay(date)).join('、')}${busiestDays.length > 2 ? ` 等 ${busiestDays.length} 日` : ''} · ${busiestCount} 單`

  return (
    <div>
      <div className="mb-4 flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="font-display text-4xl text-cream">{formatYearMonth(anchor)}</h1>
          <p className="mt-1 text-sm text-ash">圓標是當天有更的師傅。撳一日就去該週日曆。</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Link className="btn min-h-11" scroll={false} href={`/?date=${prev}&view=month`}>
            上一月
          </Link>
          <Link className="btn min-h-11" scroll={false} href={`/?date=${today}&view=month`}>
            本月
          </Link>
          <Link className="btn min-h-11" scroll={false} href={`/?date=${next}&view=month`}>
            下一月
          </Link>
          <Link className="btn btn-solid min-h-11" scroll={false} href={`/?date=${anchor}`}>
            返回週視圖
          </Link>
        </div>
      </div>

      <div className="mb-4 grid gap-3 sm:grid-cols-3">
        <Stat label="本月預約" value={`${total} 單`} />
        <Stat label="最忙的一日" value={busiest} />
        <Stat label="平均每日" value={averageLabel(total, inMonthDays.length)} />
      </div>

      <div className="panel hidden p-3 md:block">
        <div className="grid grid-cols-7 gap-2">
          {WEEKDAYS.map((label) => (
            <div key={label} className="px-1 py-2 text-center text-xs font-medium text-ash">
              {label}
            </div>
          ))}
          {days.map((date) => (
            <DayCell key={date} date={date} inMonth={date.slice(0, 7) === month} today={date === today} people={working(date)} bookings={counts[date] ?? 0} />
          ))}
        </div>
      </div>

      <ul className="space-y-2 md:hidden">
        {inMonthDays.map((date) => (
          <li key={date}>
            <DayRow date={date} today={date === today} people={working(date)} bookings={counts[date] ?? 0} />
          </li>
        ))}
      </ul>
    </div>
  )
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-xl bg-white px-4 py-3 shadow-sm">
      <p className="text-xs text-ash">{label}</p>
      <p className="num mt-1 text-lg">{value}</p>
    </div>
  )
}

function Marks({ people }: { people: Person[] }) {
  return (
    <span className="flex flex-wrap gap-1">
      {people.map((member) => (
        <span
          key={member.id}
          title={member.name}
          className="inline-flex h-5 w-5 items-center justify-center rounded-full text-[10px] font-medium text-ink"
          style={{ backgroundColor: staffTint(member.id) }}
        >
          {nameMark(member.name)}
        </span>
      ))}
    </span>
  )
}

function DayCell({
  date,
  inMonth,
  today,
  people,
  bookings,
}: {
  date: string
  inMonth: boolean
  today: boolean
  people: Person[]
  bookings: number
}) {
  return (
    <Link
      scroll={false}
      href={`/?date=${date}`}
      className={`flex min-h-28 flex-col rounded-xl px-2 py-2 ${
        inMonth ? 'bg-white shadow-sm hover:bg-sage-soft' : 'bg-white/40 text-ash/50'
      } ${today ? 'border-2 border-sage-dark' : 'border-2 border-transparent'}`}
    >
      <span className="text-sm font-medium tabular-nums">{Number(date.slice(8))}</span>
      {inMonth ? (
        <>
          <span className="mt-2">
            <Marks people={people} />
          </span>
          <span className="num mt-auto pt-2 text-xs">{bookings} 單</span>
        </>
      ) : null}
    </Link>
  )
}

function DayRow({ date, today, people, bookings }: { date: string; today: boolean; people: Person[]; bookings: number }) {
  return (
    <Link
      scroll={false}
      href={`/?date=${date}`}
      className={`flex min-h-14 items-center gap-3 rounded-xl bg-white px-4 py-3 shadow-sm ${today ? 'border-2 border-sage-dark' : 'border-2 border-transparent'}`}
    >
      <span className="w-16 shrink-0">
        <span className="block text-lg font-medium tabular-nums leading-none">{Number(date.slice(8))}</span>
        <span className="mt-1 block text-[11px] text-ash">{WEEKDAYS[weekdayIndex(date)]}</span>
      </span>
      <span className="min-w-0 flex-1">
        <Marks people={people} />
      </span>
      <span className="num shrink-0 text-base">{bookings} 單</span>
    </Link>
  )
}
