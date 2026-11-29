import Link from 'next/link'
import { addDays, formatWeekLabel, todayHkt, weekDates } from '@/lib/time'

export function DayToolbar({
  date,
  total,
  pending,
  desk,
}: {
  date: string
  total: number
  pending: number
  desk: boolean
}) {
  const today = todayHkt()
  const thisWeek = weekDates(date).includes(today)

  return (
    <div className="mb-4 flex flex-wrap items-end justify-between gap-4">
      <div>
        <h1 className="font-display text-4xl text-cream">{formatWeekLabel(date)}</h1>
        <p className="mt-1 text-sm text-ash">
          本週 {total} 個預約
          {pending > 0 ? ` · ${pending} 個待確認` : ''}
          {thisWeek ? ' · 包含今天' : ''}
        </p>
      </div>
      <div className="flex flex-wrap gap-2">
        <Link className="btn" scroll={false} href={`/?date=${addDays(date, -7)}`}>
          上一週
        </Link>
        <Link className="btn" scroll={false} href={`/?date=${today}`}>
          本週
        </Link>
        <Link className="btn" scroll={false} href={`/?date=${addDays(date, 7)}`}>
          下一週
        </Link>
        {desk ? (
          <>
            <Link className="btn" scroll={false} href={`/?date=${date}&view=month`}>
              月曆
            </Link>
            <Link className="btn btn-solid" href={`/bookings/new?date=${date}`}>
              新預約
            </Link>
          </>
        ) : null}
      </div>
    </div>
  )
}
