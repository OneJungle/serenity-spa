'use client'

import { useState, useTransition } from 'react'
import { createTimeOff, deleteTimeOff } from '@/app/actions'
import { formatWhen, hktStamp, todayHkt } from '@/lib/time'
import type { TimeOff } from '@/lib/types'

export function TimeOffManager({
  mode,
  staff,
  items,
}: {
  mode: 'live' | 'demo'
  staff: { id: string; name: string }[]
  items: TimeOff[]
}) {
  const [staffId, setStaffId] = useState(staff[0]?.id ?? '')
  const [startDate, setStartDate] = useState(todayHkt())
  const [startTime, setStartTime] = useState('12:00')
  const [endDate, setEndDate] = useState(todayHkt())
  const [endTime, setEndTime] = useState('22:00')
  const [reason, setReason] = useState('')
  const [message, setMessage] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [pending, startTransition] = useTransition()

  function submit(event: React.FormEvent) {
    event.preventDefault()
    setMessage(null)
    setError(null)
    const startsAt = hktStamp(startDate, startTime).toISOString()
    const endsAt = hktStamp(endDate, endTime).toISOString()
    if (new Date(endsAt) <= new Date(startsAt)) {
      setError('結束時間必須晚於開始時間。')
      return
    }
    if (mode === 'demo') {
      setMessage('預覽模式不會儲存放假。連接 Supabase 後，若這段時間已有待確認或已確認的預約，系統會拒絕。')
      return
    }
    startTransition(async () => {
      const result = await createTimeOff({ staffId, startsAt, endsAt, reason })
      if (!result.ok) setError(result.error)
      else setMessage(result.message)
    })
  }

  return (
    <div className="grid gap-6 lg:grid-cols-[minmax(0,22rem)_1fr]">
      <form className="panel space-y-4 p-5" onSubmit={submit}>
        <h1 className="font-display text-3xl">師傅放假</h1>
        <label className="block text-sm">
          <span className="mb-1.5 block text-ash">師傅</span>
          <select className="field" value={staffId} onChange={(event) => setStaffId(event.target.value)}>
            {staff.map((member) => (
              <option key={member.id} value={member.id}>
                {member.name}
              </option>
            ))}
          </select>
        </label>
        <div className="grid grid-cols-2 gap-3">
          <label className="block text-sm">
            <span className="mb-1.5 block text-ash">開始日期</span>
            <input className="field" type="date" value={startDate} onChange={(event) => setStartDate(event.target.value)} required />
          </label>
          <label className="block text-sm">
            <span className="mb-1.5 block text-ash">開始時間</span>
            <input className="field" type="time" value={startTime} onChange={(event) => setStartTime(event.target.value)} required />
          </label>
          <label className="block text-sm">
            <span className="mb-1.5 block text-ash">結束日期</span>
            <input className="field" type="date" value={endDate} onChange={(event) => setEndDate(event.target.value)} required />
          </label>
          <label className="block text-sm">
            <span className="mb-1.5 block text-ash">結束時間</span>
            <input className="field" type="time" value={endTime} onChange={(event) => setEndTime(event.target.value)} required />
          </label>
        </div>
        <label className="block text-sm">
          <span className="mb-1.5 block text-ash">原因（可留空）</span>
          <input className="field" value={reason} onChange={(event) => setReason(event.target.value)} maxLength={200} />
        </label>
        {error ? <p className="text-sm text-red-700">{error}</p> : null}
        {message ? <p className="text-sm text-bronze-300">{message}</p> : null}
        <button className="btn btn-solid" type="submit" disabled={pending}>
          {pending ? '儲存中…' : '記下放假'}
        </button>
      </form>

      <section className="panel p-5">
        <h2 className="text-sm text-ash">已記錄</h2>
        {items.length === 0 ? (
          <p className="py-8 text-sm text-ash">暫無放假紀錄。</p>
        ) : (
          <ul className="mt-3 divide-y divide-ember-700">
            {items.map((item) => (
              <li key={item.id} className="flex items-start justify-between gap-3 py-3 text-sm">
                <div>
                  <p>{item.staff_name}</p>
                  <p className="text-cream-muted">
                    {formatWhen(item.starts_at)} – {formatWhen(item.ends_at)}
                  </p>
                  {item.reason ? <p className="text-ash">{item.reason}</p> : null}
                </div>
                {mode === 'live' ? (
                  <button
                    type="button"
                    className="btn"
                    disabled={pending}
                    onClick={() => {
                      startTransition(async () => {
                        const result = await deleteTimeOff(item.id)
                        setError(result.ok ? null : result.error)
                        setMessage(result.ok ? result.message : null)
                      })
                    }}
                  >
                    刪除
                  </button>
                ) : null}
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  )
}
