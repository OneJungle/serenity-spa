'use client'

import { useState, useTransition } from 'react'
import { useRouter } from 'next/navigation'
import { reviewRosterWeek } from '@/app/actions'
import { slotStarts, type SlotMap } from '@/lib/shifts'
import { formatMonthDay, formatWeekLabel, rosterSubmittedLabel, weekDates } from '@/lib/time'

const WEEKDAYS = ['一', '二', '三', '四', '五', '六', '日']

export type RosterNotice = {
  staffId: string
  name: string
  weekStart: string
  slots: SlotMap
}

export function RosterInbox({ items }: { items: RosterNotice[] }) {
  const router = useRouter()
  const [notes, setNotes] = useState<Record<string, string>>({})
  const [openId, setOpenId] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [pendingId, setPendingId] = useState<string | null>(null)
  const [pending, startTransition] = useTransition()
  const times = slotStarts()

  if (items.length === 0) return null

  function review(item: RosterNotice, decision: 'approve' | 'changes') {
    const id = `${item.staffId}:${item.weekStart}`
    setError(null)
    setPendingId(id)
    startTransition(async () => {
      const result = await reviewRosterWeek(item.staffId, item.weekStart, decision, notes[id] ?? '')
      setPendingId(null)
      if (!result.ok) {
        setError(result.error)
        return
      }
      router.refresh()
    })
  }

  return (
    <section className="panel mb-4 px-4 py-4 sm:px-5">
      <h2 className="font-display text-2xl text-cream">更表待批</h2>
      <p className="mt-1 text-sm text-ash">批准之後，日曆先會按呢份更表把沒有更的時段變灰。</p>
      {error ? <p className="mt-3 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">{error}</p> : null}
      <ul className="mt-3 space-y-3">
        {items.map((item) => {
          const id = `${item.staffId}:${item.weekStart}`
          const busy = pending && pendingId === id
          const open = openId === id
          const days = weekDates(item.weekStart)
          return (
            <li key={id} className="rounded-2xl border border-ember-700 bg-ember-950/70 px-3 py-3">
              <p className="text-base text-cream">{rosterSubmittedLabel(item.name, item.weekStart)}</p>
              <p className="mt-1 text-sm text-ash">{formatWeekLabel(item.weekStart)}</p>
              <label className="mt-3 block text-xs text-ash">
                修改原因（可留空）
                <input
                  className="field mt-1 min-h-11"
                  maxLength={200}
                  value={notes[id] ?? ''}
                  disabled={busy}
                  onChange={(event) => setNotes((current) => ({ ...current, [id]: event.target.value }))}
                />
              </label>
              <div className="mt-3 flex flex-col gap-2 sm:flex-row">
                <button type="button" className="btn btn-solid min-h-12 flex-1" disabled={busy} onClick={() => review(item, 'approve')}>
                  {busy ? '處理中…' : '批准'}
                </button>
                <button type="button" className="btn min-h-12 flex-1" disabled={busy} onClick={() => review(item, 'changes')}>
                  要求修改
                </button>
                <button type="button" className="btn min-h-12 flex-1" disabled={busy} onClick={() => setOpenId(open ? null : id)}>
                  {open ? '收起格仔' : '查看格仔'}
                </button>
              </div>
              {open ? (
                <div className="mt-3 overflow-x-auto">
                  <div className="grid min-w-[22rem] grid-cols-[3rem_repeat(7,minmax(2.4rem,1fr))] gap-1">
                    <div />
                    {days.map((date, index) => (
                      <div key={date} className="py-1 text-center text-[11px] text-ash">
                        <div>{WEEKDAYS[index]}</div>
                        <div className="text-cream">{Number(date.slice(8))}</div>
                      </div>
                    ))}
                    {times.map((time) => (
                      <div key={time} className="contents">
                        <div className="flex min-h-8 items-center justify-end pr-1 text-[11px] text-ash">{time}</div>
                        {days.map((date) => {
                          const on = (item.slots[date] ?? []).includes(time)
                          return (
                            <div
                              key={`${date}-${time}`}
                              className={`min-h-8 rounded-xl text-center text-[11px] font-medium leading-8 ${on ? 'bg-sage text-white' : 'bg-ember-850 text-ash'}`}
                            >
                              {on ? '閒' : '休'}
                            </div>
                          )
                        })}
                      </div>
                    ))}
                  </div>
                  <p className="mt-2 text-xs text-ash">{formatMonthDay(days[0])}起，綠色是得閒。</p>
                </div>
              ) : null}
            </li>
          )
        })}
      </ul>
    </section>
  )
}
