'use client'

import { useEffect, useRef } from 'react'
import type { CalendarStaff } from '@/lib/move'
import { staffTint } from '@/lib/staff-tint'
import { CLOSE_MIN, OPEN_MIN, formatClock, hktDate, hktMinutes } from '@/lib/time'
import type { Booking } from '@/lib/types'

export type MenuPoint = { x: number; y: number }
export type CalendarService = { id: string; name: string; duration_minutes: number }

export type BookingDraft = {
  guestName: string
  guestPhone: string
  serviceId: string
  staffId: string
  date: string
  time: string
  notes: string
}

export function usePressMenu(enabled: boolean, onFire: (point: MenuPoint) => void) {
  const timer = useRef<number | null>(null)
  const origin = useRef<MenuPoint | null>(null)
  const kind = useRef<'mouse' | 'touch'>('mouse')
  const opened = useRef(false)

  function clear() {
    if (timer.current != null) window.clearTimeout(timer.current)
    timer.current = null
  }

  useEffect(() => clear, [])

  return {
    onContextMenu(event: React.MouseEvent) {
      if (!enabled) return
      event.preventDefault()
      if (kind.current === 'touch') return
      opened.current = true
      onFire({ x: event.clientX, y: event.clientY })
    },
    onPointerDown(event: React.PointerEvent) {
      kind.current = event.pointerType === 'touch' ? 'touch' : 'mouse'
      if (!enabled || event.pointerType === 'mouse') return
      origin.current = { x: event.clientX, y: event.clientY }
      clear()
      const point = origin.current
      timer.current = window.setTimeout(() => {
        opened.current = true
        onFire(point)
      }, 1000)
    },
    onPointerMove(event: React.PointerEvent) {
      const start = origin.current
      if (!start) return
      if (Math.hypot(event.clientX - start.x, event.clientY - start.y) > 12) clear()
    },
    onPointerUp() {
      clear()
    },
    onPointerCancel() {
      clear()
    },
    consumeClick(event: React.MouseEvent) {
      if (!opened.current) return false
      opened.current = false
      event.preventDefault()
      event.stopPropagation()
      return true
    },
  }
}

export function BookingMenu({
  point,
  booking,
  staff,
  mode,
  onClose,
  onEdit,
  onTime,
  onShowStaff,
  onPickStaff,
  onAskCancel,
  onConfirmCancel,
  onComplete,
}: {
  point: MenuPoint
  booking: Booking
  staff: CalendarStaff[]
  mode: 'actions' | 'confirm-cancel' | 'pick-staff'
  onClose: () => void
  onEdit: () => void
  onTime: () => void
  onShowStaff: () => void
  onPickStaff: (staffId: string) => void
  onAskCancel: () => void
  onConfirmCancel: () => void
  onComplete: () => void
}) {
  const ref = useRef<HTMLDivElement>(null)

  useEffect(() => {
    function onPointer(event: PointerEvent) {
      if (ref.current?.contains(event.target as Node)) return
      onClose()
    }
    window.addEventListener('pointerdown', onPointer)
    return () => window.removeEventListener('pointerdown', onPointer)
  }, [onClose])

  useEffect(() => {
    const node = ref.current
    if (!node) return
    const box = node.getBoundingClientRect()
    const left = Math.max(8, Math.min(point.x, window.innerWidth - box.width - 8))
    const top = Math.max(8, Math.min(point.y, window.innerHeight - box.height - 8))
    node.style.left = `${left}px`
    node.style.top = `${top}px`
  }, [point, mode])

  const choices = staff.filter((member) => !member.serviceIds || member.serviceIds.includes(booking.service_id))

  return (
    <>
    <button type="button" className="scrim fixed inset-0 z-[70]" aria-label="關閉選單" onClick={onClose} />
    <div ref={ref} className="fixed z-[80] w-52 rounded-xl border border-black/5 bg-white p-2 shadow-sm" role="menu" style={{ left: point.x, top: point.y }}>
      {mode === 'confirm-cancel' ? (
        <div className="px-2 py-2">
          <p className="px-1 text-sm text-cream">肯定取消？</p>
          <button type="button" className="btn btn-solid mt-3 min-h-12 w-full" onClick={onConfirmCancel}>
            肯定取消
          </button>
          <button type="button" className="btn mt-2 min-h-12 w-full" onClick={onClose}>
            返回
          </button>
        </div>
      ) : null}
      {mode === 'pick-staff' ? (
        <div className="max-h-80 overflow-y-auto">
          <p className="px-2 py-1 text-xs text-ash">換師傅</p>
          {choices.map((member) => (
            <button
              key={member.id}
              type="button"
              className="btn min-h-12 w-full justify-start"
              disabled={member.id === booking.staff_id}
              onClick={() => onPickStaff(member.id)}
            >
              <i className="mr-2 inline-block h-3 w-[3px] rounded-full" style={{ backgroundColor: staffTint(member.id) }} />
              {member.name}
            </button>
          ))}
          <button type="button" className="btn mt-1 min-h-12 w-full" onClick={onClose}>
            返回
          </button>
        </div>
      ) : null}
      {mode === 'actions' ? (
        <div className="flex flex-col gap-1">
          <MenuButton onClick={onEdit}>修改資料</MenuButton>
          {booking.status !== 'completed' ? <MenuButton onClick={onTime}>改時間</MenuButton> : null}
          {booking.status !== 'completed' ? <MenuButton onClick={onShowStaff}>換師傅</MenuButton> : null}
          <MenuButton onClick={onAskCancel}>取消 booking</MenuButton>
          {booking.status !== 'completed' ? <MenuButton onClick={onComplete}>標記完成</MenuButton> : null}
        </div>
      ) : null}
    </div>
    </>
  )
}

function MenuButton({ children, onClick }: { children: string; onClick: () => void }) {
  return (
    <button type="button" role="menuitem" className="btn min-h-12 w-full justify-start" onClick={onClick}>
      {children}
    </button>
  )
}

export function BookingEditModal({
  booking,
  services,
  staff,
  focus,
  pending,
  onClose,
  onSave,
}: {
  booking: Booking
  services: CalendarService[]
  staff: CalendarStaff[]
  focus: 'all' | 'time'
  pending: boolean
  onClose: () => void
  onSave: (draft: BookingDraft) => void
}) {
  const timeRef = useRef<HTMLInputElement>(null)
  const startDate = hktDate(booking.starts_at)
  const startTime = formatClock(hktMinutes(booking.starts_at))
  const locked = booking.status === 'completed'

  useEffect(() => {
    if (focus === 'time') timeRef.current?.focus()
  }, [focus])

  function submit(formData: FormData) {
    onSave({
      guestName: String(formData.get('guestName') ?? ''),
      guestPhone: String(formData.get('guestPhone') ?? ''),
      serviceId: String(formData.get('serviceId') ?? ''),
      staffId: String(formData.get('staffId') ?? ''),
      date: String(formData.get('date') ?? ''),
      time: String(formData.get('time') ?? ''),
      notes: String(formData.get('notes') ?? ''),
    })
  }

  return (
    <div className="fixed inset-0 z-[85] flex items-end justify-center p-3 sm:items-center" role="dialog" aria-modal="true" aria-labelledby="edit-booking-title">
      <button type="button" className="scrim absolute inset-0" aria-label="關閉" onClick={onClose} />
      <form
        className="panel relative z-10 flex max-h-[92vh] w-full max-w-lg flex-col overflow-hidden"
        onSubmit={(event) => {
          event.preventDefault()
          submit(new FormData(event.currentTarget))
        }}
      >
        <div className="px-5 pt-5">
          <h2 id="edit-booking-title" className="text-2xl font-semibold tracking-tight text-ink">
            {focus === 'time' ? '改時間' : '修改資料'}
          </h2>
        </div>
        <div className="mt-4 space-y-3 overflow-y-auto px-5 pb-3">
          {locked ? <p className="text-sm text-ash">已完成的預約不能移動。服務、時間和師傅已鎖定。</p> : null}
          {locked ? (
            <>
              <input type="hidden" name="serviceId" value={booking.service_id} />
              <input type="hidden" name="staffId" value={booking.staff_id} />
              <input type="hidden" name="date" value={startDate} />
              <input type="hidden" name="time" value={startTime} />
            </>
          ) : null}
          <Field label="客人名">
            <input className="field min-h-12" name="guestName" defaultValue={booking.guest_name} required maxLength={100} />
          </Field>
          <Field label="電話">
            <input className="field min-h-12" name="guestPhone" defaultValue={booking.guest_phone} required minLength={6} maxLength={30} />
          </Field>
          <Field label="服務項目">
            <select className="field min-h-12" name={locked ? undefined : 'serviceId'} defaultValue={booking.service_id} required disabled={locked}>
              {services.map((service) => (
                <option key={service.id} value={service.id}>
                  {service.name} · {service.duration_minutes} 分鐘
                </option>
              ))}
            </select>
          </Field>
          <Field label="師傅">
            <select className="field min-h-12" name={locked ? undefined : 'staffId'} defaultValue={booking.staff_id} required disabled={locked}>
              {staff.map((member) => (
                <option key={member.id} value={member.id}>
                  {member.name}
                </option>
              ))}
            </select>
          </Field>
          <div className="grid grid-cols-2 gap-3">
            <Field label="日期">
              <input className="field min-h-12" type="date" name={locked ? undefined : 'date'} defaultValue={startDate} required disabled={locked} />
            </Field>
            <Field label="時間">
              <input ref={timeRef} className="field min-h-12" type="time" name={locked ? undefined : 'time'} step={1800} min={formatClock(OPEN_MIN)} max={formatClock(CLOSE_MIN)} defaultValue={startTime} required disabled={locked} />
            </Field>
          </div>
          <Field label="備註">
            <textarea className="field min-h-24" name="notes" defaultValue={booking.notes ?? ''} maxLength={500} />
          </Field>
        </div>
        <div className="flex gap-2 border-t border-ember-700 px-5 py-4">
          <button type="button" className="btn min-h-12 flex-1" onClick={onClose} disabled={pending}>
            取消
          </button>
          <button type="submit" className="btn btn-solid min-h-12 flex-1" disabled={pending}>
            {pending ? '儲存中…' : '儲存'}
          </button>
        </div>
      </form>
    </div>
  )
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <label className="block text-sm text-ash">
      {label}
      <div className="mt-1">{children}</div>
    </label>
  )
}
