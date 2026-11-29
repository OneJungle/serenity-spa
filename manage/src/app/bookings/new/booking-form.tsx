'use client'

import { useEffect, useMemo, useState, useTransition } from 'react'
import Link from 'next/link'
import { createBooking } from '@/app/actions'
import { chooseStaff, isFree } from '@/lib/availability'
import { buildDemo } from '@/lib/demo'
import { humanError } from '@/lib/errors'
import { createClient } from '@/lib/supabase/client'
import { formatClock, formatHktTime, hkd, hktStamp, todayHkt } from '@/lib/time'
import type { Service } from '@/lib/types'

type StaffOption = { id: string; name: string; serviceIds: string[] }
type Slot = { startsAt: string; staff: { id: string; name: string }[] }

function groupSlots(rows: { starts_at: string; staff_id: string; staff_name: string }[]): Slot[] {
  const map = new Map<string, Slot>()
  for (const row of rows) {
    const slot = map.get(row.starts_at) ?? { startsAt: row.starts_at, staff: [] }
    slot.staff.push({ id: row.staff_id, name: row.staff_name })
    map.set(row.starts_at, slot)
  }
  return [...map.values()].sort((a, b) => a.startsAt.localeCompare(b.startsAt))
}

function previewSlots(service: Service, date: string): Slot[] {
  const demo = buildDemo(date)
  const slots: Slot[] = []
  for (let minutes = 12 * 60; minutes + service.duration_minutes <= 22 * 60; minutes += 30) {
    const start = hktStamp(date, formatClock(minutes))
    const end = new Date(start.getTime() + service.duration_minutes * 60 * 1000)
    const available = demo.roster.filter((member) =>
      isFree(member, service.id, start, end, demo.bookings, demo.timeOff),
    )
    if (available.length > 0) {
      slots.push({
        startsAt: start.toISOString(),
        staff: available.map((member) => ({ id: member.id, name: member.name })),
      })
    }
  }
  return slots
}

export function BookingForm({
  mode,
  initialDate,
  services,
  staff,
}: {
  mode: 'live' | 'demo'
  initialDate: string
  services: Service[]
  staff: StaffOption[]
}) {
  const [guestName, setGuestName] = useState('')
  const [guestPhone, setGuestPhone] = useState('')
  const [serviceId, setServiceId] = useState(services[0]?.id ?? '')
  const [date, setDate] = useState(initialDate)
  const [staffId, setStaffId] = useState('')
  const [startsAt, setStartsAt] = useState('')
  const [slots, setSlots] = useState<Slot[]>([])
  const [slotError, setSlotError] = useState<string | null>(null)
  const [loadingSlots, setLoadingSlots] = useState(true)
  const [message, setMessage] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [pending, startTransition] = useTransition()

  const service = services.find((item) => item.id === serviceId) ?? null
  const qualified = staff.filter((member) => member.serviceIds.includes(serviceId))

  useEffect(() => {
    if (!service) return
    let cancelled = false
    async function load() {
      setLoadingSlots(true)
      setSlotError(null)
      if (mode === 'demo') {
        if (!cancelled) {
          setSlots(previewSlots(service!, date))
          setLoadingSlots(false)
        }
        return
      }
      const supabase = createClient()
      const { data, error: rpcError } = await supabase.rpc('open_slots', {
        p_service_id: serviceId,
        p_day: date,
        p_staff_id: null,
      })
      if (cancelled) return
      if (rpcError) {
        setSlotError(humanError(rpcError.message))
        setSlots([])
      } else {
        setSlots(groupSlots((data ?? []) as { starts_at: string; staff_id: string; staff_name: string }[]))
      }
      setLoadingSlots(false)
    }
    void load()
    return () => {
      cancelled = true
    }
  }, [date, mode, service, serviceId])

  const visibleSlots = useMemo(() => {
    const upcoming = slots.filter((slot) => new Date(slot.startsAt).getTime() > Date.now() - 60_000)
    if (!staffId) return upcoming
    return upcoming.filter((slot) => slot.staff.some((member) => member.id === staffId))
  }, [slots, staffId])

  useEffect(() => {
    if (startsAt && !visibleSlots.some((slot) => slot.startsAt === startsAt)) setStartsAt('')
  }, [startsAt, visibleSlots])

  function submit(confirm: boolean) {
    setError(null)
    setMessage(null)
    if (!guestName.trim() || guestPhone.trim().length < 6) {
      setError('請填寫客人姓名和電話。')
      return
    }
    if (!service || !startsAt) {
      setError('請選擇服務和時間。')
      return
    }
    if (mode === 'demo') {
      const demo = buildDemo(date)
      const start = new Date(startsAt)
      const end = new Date(start.getTime() + service.duration_minutes * 60 * 1000)
      const chosen = chooseStaff(demo.roster, service.id, start, end, demo.bookings, demo.timeOff, staffId || null)
      setMessage(
        chosen
          ? `預覽：${formatHktTime(startsAt)} 會交給${chosen.name}${staffId ? '' : '（系統分配）'}。連接 Supabase 後才會儲存和發送 WhatsApp。`
          : '這段時間沒有師傅。',
      )
      return
    }

    startTransition(async () => {
      const result = await createBooking({
        guestName,
        guestPhone,
        serviceId,
        startsAt,
        staffId: staffId || null,
        confirm,
      })
      if (!result.ok) setError(result.error)
      else setMessage(result.message)
    })
  }

  return (
    <form
      className="panel space-y-5 p-5 sm:p-7"
      onSubmit={(event) => {
        event.preventDefault()
        submit(true)
      }}
    >
      <div className="grid gap-4 sm:grid-cols-2">
        <label className="block text-sm">
          <span className="mb-1.5 block text-ash">客人姓名</span>
          <input className="field" value={guestName} onChange={(event) => setGuestName(event.target.value)} required maxLength={100} />
        </label>
        <label className="block text-sm">
          <span className="mb-1.5 block text-ash">電話</span>
          <input className="field" value={guestPhone} onChange={(event) => setGuestPhone(event.target.value)} required minLength={6} maxLength={30} placeholder="9123 4567" />
        </label>
      </div>

      <label className="block text-sm">
        <span className="mb-1.5 block text-ash">服務</span>
        <select
          className="field"
          value={serviceId}
          onChange={(event) => {
            setServiceId(event.target.value)
            setStaffId('')
            setStartsAt('')
          }}
        >
          {services.map((item) => (
            <option key={item.id} value={item.id}>
              {item.name} · {hkd(item.price)}
            </option>
          ))}
        </select>
      </label>

      <div className="grid gap-4 sm:grid-cols-2">
        <label className="block text-sm">
          <span className="mb-1.5 block text-ash">日期</span>
          <input className="field" type="date" min={todayHkt()} value={date} onChange={(event) => setDate(event.target.value)} required />
        </label>
        <label className="block text-sm">
          <span className="mb-1.5 block text-ash">師傅</span>
          <select className="field" value={staffId} onChange={(event) => setStaffId(event.target.value)}>
            <option value="">系統分配</option>
            {qualified.map((member) => (
              <option key={member.id} value={member.id}>
                {member.name}
              </option>
            ))}
          </select>
        </label>
      </div>

      <div>
        <p className="mb-2 text-sm text-ash">{loadingSlots ? '正在查看空檔…' : '可預約時間'}</p>
        {slotError ? <p className="text-sm text-red-700">{slotError}</p> : null}
        {!loadingSlots && visibleSlots.length === 0 ? (
          <p className="text-sm text-ash">這一天沒有符合條件的空檔。換一天、換師傅，或讓系統分配。</p>
        ) : (
          <div className="flex flex-wrap gap-2">
            {visibleSlots.map((slot) => (
              <button
                key={slot.startsAt}
                type="button"
                onClick={() => setStartsAt(slot.startsAt)}
                className={`rounded-full px-3 py-1.5 text-sm font-medium tabular-nums ${
                  startsAt === slot.startsAt ? 'bg-sage text-white' : 'bg-sage-soft text-sage-dark'
                }`}
              >
                {formatHktTime(slot.startsAt)}
                <span className="ml-1 text-[11px] text-ash">{staffId ? '' : `${slot.staff.length} 位`}</span>
              </button>
            ))}
          </div>
        )}
        <p className="mt-3 text-xs leading-5 text-ash">
          不指定師傅時，系統會找當時在更、懂得這項服務、沒有放假，而且沒有其他預約的師傅。同日預約較少的人會優先。同一個師傅的時間不會重疊。
        </p>
      </div>

      {error ? <p className="text-sm text-red-700">{error}</p> : null}
      {message ? <p className="text-sm text-bronze-300">{message}</p> : null}

      <div className="flex flex-wrap gap-2">
        <button className="btn btn-solid" type="submit" disabled={pending || !startsAt}>
          {pending ? '處理中…' : '建立並確認'}
        </button>
        <button className="btn" type="button" disabled={pending || !startsAt} onClick={() => submit(false)}>
          只建立為待確認
        </button>
        <Link className="btn" href={`/?date=${date}`}>
          返回日曆
        </Link>
      </div>
    </form>
  )
}
