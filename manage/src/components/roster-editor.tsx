'use client'

import { useState, useTransition } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { saveRosterWeek } from '@/app/actions'
import { sameSlots, shiftWeek, slotStarts, templateWeek, type SlotMap } from '@/lib/shifts'
import type { RosterStatus } from '@/lib/types'
import { addDays, formatMonthDay, formatWeekLabel, todayHkt, weekDates } from '@/lib/time'
import type { WeeklySchedule } from '@/lib/types'

const WEEKDAYS = ['週一', '週二', '週三', '週四', '週五', '週六', '週日']

export function RosterEditor({
  live,
  weekStart,
  schedule,
  saved,
  previous,
  status = null,
  reviewNote = null,
  hasApproved = false,
  approval = true,
}: {
  live: boolean
  weekStart: string
  schedule: WeeklySchedule
  saved: SlotMap | null
  previous: SlotMap | null
  status?: RosterStatus | null
  reviewNote?: string | null
  hasApproved?: boolean
  approval?: boolean
}) {
  const router = useRouter()
  const days = weekDates(weekStart)
  const times = slotStarts()
  const baseline = saved ?? templateWeek(schedule, weekStart)
  const [slots, setSlots] = useState<SlotMap>(baseline)
  const [message, setMessage] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState<'save' | 'copy' | null>(null)
  const [pending, startTransition] = useTransition()
  const today = todayHkt()
  const dirty = !sameSlots(slots, baseline)
  const pastWeek = addDays(weekStart, 6) < today

  function statusCopy() {
    if (!approval) {
      return saved
        ? '這個星期已提交。審批功能尚未寫入資料庫，提交後會直接更新日曆。'
        : '這個星期尚未提交，日曆沿用標準更表。審批功能尚未寫入資料庫，提交後會直接生效。'
    }
    if (!saved || !status) return '這個星期尚未提交。日曆沿用標準更表。提交後要等管理員批准，先會按格仔變灰。'
    if (status === 'pending') {
      return hasApproved
        ? '已提交，等管理員批准。批准前，日曆保持上次已批准的更表。'
        : '已提交，等管理員批准。批准前，日曆沿用標準更表。'
    }
    if (status === 'changes_requested') {
      return reviewNote ? `管理員要求修改：${reviewNote}` : '管理員要求修改。請改完再提交。'
    }
    return '已批准。日曆只接受這些得閒時段，沒有更的時段會變灰。'
  }

  function toggle(date: string, time: string) {
    if (date < today) return
    setMessage(null)
    setError(null)
    setSlots((current) => {
      const list = current[date] ?? []
      const next = list.includes(time) ? list.filter((item) => item !== time) : [...list, time].sort()
      return { ...current, [date]: next }
    })
  }

  function copiedWeek(): SlotMap {
    const source = previous ?? templateWeek(schedule, addDays(weekStart, -7))
    const copied = shiftWeek(source, addDays(weekStart, -7), weekStart)
    const next: SlotMap = {}
    for (const date of days) next[date] = date < today ? [...(slots[date] ?? [])] : copied[date] ?? []
    return next
  }

  function copyPrevious() {
    setSlots(copiedWeek())
    setMessage(previous ? '已抄入上星期的更表，按提交才會儲存。' : '上星期未有提交，已抄入標準更表，按提交才會儲存。')
    setError(null)
  }

  function submit(nextSlots?: SlotMap, kind: 'save' | 'copy' = 'save') {
    const payload = nextSlots ?? slots
    if (nextSlots) setSlots(nextSlots)
    setError(null)
    setMessage(null)
    if (!live) {
      setMessage('預覽模式不會寫入資料庫。')
      return
    }
    setBusy(kind)
    startTransition(async () => {
      const result = await saveRosterWeek(weekStart, payload)
      setBusy(null)
      if (!result.ok) {
        setError(result.error)
        return
      }
      const usedTemplate = kind === 'copy' && !previous
      const waiting = approval ? result.message : '更表已儲存。日曆只會接受這些得閒時段。'
      setMessage(usedTemplate && approval ? '上星期未有更表，已用標準更表提交，等管理員批准。' : waiting)
      router.refresh()
    })
  }

  function autoCopy() {
    const next = copiedWeek()
    setSlots(next)
    setError(null)
    if (saved && (!approval || status === 'confirmed') && sameSlots(next, saved)) {
      setMessage(approval ? '這個星期已批准，同上星期一樣，不用再交。' : '這份更表已經同上星期一樣。')
      return
    }
    if (saved && status === 'pending' && sameSlots(next, saved)) {
      setMessage('這份更表已經提交，等管理員批准。')
      return
    }
    submit(next, 'copy')
  }

  return (
    <div>
      <div className="mb-4 flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="font-display text-4xl text-cream">我的更表</h1>
          <p className="mt-1 text-sm text-ash">{formatWeekLabel(weekStart)} · 撳格仔切換得閒或放假</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Link className="btn min-h-11" scroll={false} href={`/roster?date=${addDays(weekStart, -7)}`}>
            上一週
          </Link>
          <Link className="btn min-h-11" scroll={false} href={`/roster?date=${today}`}>
            本週
          </Link>
          <Link className="btn min-h-11" scroll={false} href={`/roster?date=${addDays(weekStart, 7)}`}>
            下一週
          </Link>
        </div>
      </div>

      <p className="mb-3 text-sm leading-6 text-ash">{statusCopy()} 淺色是放假，綠色是得閒。</p>

      {message ? <p className="mb-3 rounded-2xl border border-bronze-500/30 bg-ember-850 px-4 py-3 text-sm text-candle">{message}</p> : null}
      {error ? <p className="mb-3 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">{error}</p> : null}

      <div className="mb-3 flex flex-wrap gap-2">
        <span className="inline-flex min-h-11 items-center gap-2 rounded-full border border-ember-700 px-3 text-sm">
          <i className="inline-block h-4 w-4 rounded bg-bronze-500" /> 得閒
        </span>
        <span className="inline-flex min-h-11 items-center gap-2 rounded-full border border-ember-700 px-3 text-sm text-ash">
          <i className="inline-block h-4 w-4 rounded bg-white shadow-sm" /> 放假
        </span>
      </div>

      <div className="-mx-3 overflow-x-auto px-3">
        <div className="grid min-w-[22rem] grid-cols-[3.25rem_repeat(7,minmax(2.75rem,1fr))] gap-1">
          <div />
          {days.map((date, index) => (
            <div key={date} className="flex min-h-12 flex-col items-center justify-center rounded-xl text-center text-ash">
              <span className="text-[11px]">{WEEKDAYS[index]}</span>
              <span className="text-sm font-medium tabular-nums text-ink">{Number(date.slice(8))}</span>
              {date === today ? <span className="mt-0.5 h-0.5 w-4 rounded-full bg-sage" /> : null}
            </div>
          ))}
          {times.map((time) => (
            <div key={time} className="contents">
              <div className="flex min-h-12 items-center justify-end pr-1 text-[11px] text-ash">{time}</div>
              {days.map((date) => {
                const on = (slots[date] ?? []).includes(time)
                const locked = date < today || pastWeek
                return (
                  <button
                    key={`${date}-${time}`}
                    type="button"
                    aria-pressed={on}
                    aria-label={`${formatMonthDay(date)} ${time} ${on ? '得閒' : '放假'}`}
                    disabled={locked || pending}
                    onClick={() => toggle(date, time)}
                    className={`min-h-12 rounded-xl text-sm font-medium tabular-nums touch-manipulation ${
                      on ? 'bg-sage text-white' : 'bg-white text-ash shadow-sm'
                    } disabled:opacity-40`}
                  >
                    {on ? '閒' : '休'}
                  </button>
                )
              })}
            </div>
          ))}
        </div>
      </div>

      <div className="sticky bottom-0 mt-4 flex flex-col gap-2 bg-ember-950/95 py-3">
        <button type="button" className="btn btn-solid min-h-12 w-full" disabled={pastWeek || pending} onClick={autoCopy}>
          {busy === 'copy' ? '提交中…' : '自動複製上星期'}
        </button>
        <button type="button" className="btn min-h-12 w-full" disabled={pastWeek || pending} onClick={copyPrevious}>
          複製上星期更表
        </button>
        <button
          type="button"
          className="btn btn-solid min-h-12 w-full"
          disabled={pastWeek || pending || (!dirty && status !== 'changes_requested' && !!saved)}
          onClick={() => submit()}
        >
          {busy === 'save' ? '儲存中…' : '提交更表'}
        </button>
      </div>
    </div>
  )
}
