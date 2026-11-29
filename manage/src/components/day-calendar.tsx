'use client'

import { useEffect, useMemo, useRef, useState, useTransition } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { moveBooking, resendWhatsApp, setBookingStatus, updateBooking } from '@/app/actions'
import { BookingEditModal, BookingMenu, usePressMenu, type BookingDraft, type CalendarService, type MenuPoint } from '@/components/booking-menu'
import { CalendarDnd, DragCard, DropColumn } from '@/components/calendar-drag'
import { assignLanes, GRID_PX, minutesToY, ROW_PX, VIEW_END, VIEW_START } from '@/lib/calendar'
import { STATUS_LABEL } from '@/lib/labels'
import { findMoveConflict, guestClashMessage, type CalendarStaff } from '@/lib/move'
import { staffTint } from '@/lib/staff-tint'
import { columnOnTimes, effectiveSlots, offSpans } from '@/lib/shifts'
import { normalizePhone } from '@/lib/phone'
import { addDays, formatClock, formatDayLabel, formatHktTime, formatWhen, hktDate, hktMinutes, hktStamp, hkd, isValidDate, todayHkt, weekDates } from '@/lib/time'
import type { Booking, BookingStatus, TimeOff } from '@/lib/types'

const WEEKDAYS = ['週一', '週二', '週三', '週四', '週五', '週六', '週日']

const gridStyle = {
  height: GRID_PX,
  backgroundImage:
    'linear-gradient(to bottom, rgba(124, 154, 130, 0.22) 1px, transparent 1px), linear-gradient(to bottom, rgba(45, 45, 45, 0.06) 1px, transparent 1px)',
  backgroundSize: `100% ${ROW_PX * 2}px, 100% ${ROW_PX}px`,
}

type Span = { start: number; end: number }
type Placement = { staff_id: string; staff_name: string; starts_at: string; ends_at: string }

function spanOnDate(starts: string, ends: string, date: string) {
  const startDate = hktDate(starts)
  const endDate = hktDate(ends)
  if (startDate > date || endDate < date) return null
  const start = startDate === date ? hktMinutes(starts) : 0
  const end = endDate === date ? hktMinutes(ends) : 24 * 60
  if (end <= start) return null
  return { start, end }
}

function visibleBox(span: Span) {
  const start = Math.max(span.start, VIEW_START)
  const end = Math.min(span.end, VIEW_END)
  if (end - start < 1) return null
  const top = minutesToY(start)
  const height = Math.max(minutesToY(end) - top - 2, 16)
  return { top, height }
}

function statusClass(status: BookingStatus, selected: boolean) {
  const ring = selected ? 'ring-2 ring-sage/50' : ''
  if (status === 'pending') return `border border-amber-400 bg-amber-50 text-amber-950 ${ring}`
  if (status === 'confirmed') return `border border-emerald-600/40 bg-emerald-50 text-emerald-950 ${ring}`
  if (status === 'cancelled') return `border border-neutral-300 bg-neutral-100 text-neutral-500 ${ring}`
  return `border border-sage/20 bg-white text-cream-muted ${ring}`
}

function placedBookings(items: Booking[], date: string, staffId?: string) {
  const spans = items.flatMap((booking) => {
    if (staffId && booking.staff_id !== staffId) return []
    const span = spanOnDate(booking.starts_at, booking.ends_at, date)
    if (!span) return []
    return [{ ...booking, start: span.start, end: span.end }]
  })
  return assignLanes(spans)
}

function placedTimeOff(items: TimeOff[], date: string, staffId?: string) {
  const spans = items.flatMap((item) => {
    if (staffId && item.staff_id !== staffId) return []
    const span = spanOnDate(item.starts_at, item.ends_at, date)
    if (!span) return []
    return [{ ...item, start: span.start, end: span.end }]
  })
  return assignLanes(spans)
}

export function DayCalendar({
  date,
  bookings,
  timeOff,
  staff,
  services,
  desk,
  live,
}: {
  date: string
  bookings: Booking[]
  timeOff: TimeOff[]
  staff: CalendarStaff[]
  services: CalendarService[]
  desk: boolean
  live: boolean
}) {
  const router = useRouter()
  const [selectedId, setSelectedId] = useState<string | null>(null)
  const [toast, setToast] = useState<string | null>(null)
  const [overview, setOverview] = useState(false)
  const [warning, setWarning] = useState<string | null>(null)
  const [warningTitle, setWarningTitle] = useState('無法移動')
  const [menu, setMenu] = useState<{ bookingId: string; point: MenuPoint; mode: 'actions' | 'confirm-cancel' | 'pick-staff' } | null>(null)
  const [edit, setEdit] = useState<{ bookingId: string; focus: 'all' | 'time' } | null>(null)
  const [gone, setGone] = useState<string[]>([])
  const [placements, setPlacements] = useState<Record<string, Placement>>({})
  const [pending, startTransition] = useTransition()
  const [now, setNow] = useState(() => new Date())
  const weekRef = useRef<HTMLDivElement>(null)
  const swipe = useRef<{ x: number; y: number; left: number; inside: boolean } | null>(null)
  const swiped = useRef(false)
  const draggingRef = useRef(false)
  const suppressSwipe = useRef(false)

  const days = useMemo(() => weekDates(date), [date])
  const today = hktDate(now)
  const nowMinutes = hktMinutes(now)
  const selected = bookings.find((booking) => booking.id === selectedId) ?? null

  useEffect(() => {
    const timer = window.setInterval(() => setNow(new Date()), 60_000)
    return () => window.clearInterval(timer)
  }, [])

  useEffect(() => {
    function onKey(event: KeyboardEvent) {
      if (event.key !== 'Escape') return
      if (warning) {
        setWarning(null)
        return
      }
      if (menu) {
        setMenu(null)
        return
      }
      if (edit) {
        setEdit(null)
        return
      }
      setSelectedId(null)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [warning, menu, edit])

  useEffect(() => {
    if (!overview) return
    if (window.matchMedia('(min-width: 1024px)').matches) return
    const scroller = weekRef.current
    const column = scroller?.querySelector<HTMLElement>(`[data-day="${date}"]`)
    if (!scroller || !column) return
    const columnBox = column.getBoundingClientRect()
    const scrollerBox = scroller.getBoundingClientRect()
    const delta = columnBox.left - scrollerBox.left - (scrollerBox.width - columnBox.width) / 2
    scroller.scrollTo({ left: scroller.scrollLeft + delta, behavior: 'smooth' })
  }, [overview, date])

  const viewBookings = useMemo(
    () =>
      bookings
        .filter((booking) => !gone.includes(booking.id))
        .map((booking) => (placements[booking.id] ? { ...booking, ...placements[booking.id] } : booking)),
    [bookings, placements, gone],
  )

  useEffect(() => {
    setPlacements((current) => {
      let changed = false
      const next = { ...current }
      for (const [id, place] of Object.entries(current)) {
        const booking = bookings.find((item) => item.id === id)
        if (
          booking &&
          booking.staff_id === place.staff_id &&
          new Date(booking.starts_at).getTime() === new Date(place.starts_at).getTime()
        ) {
          delete next[id]
          changed = true
        }
      }
      return changed ? next : current
    })
  }, [bookings])

  const dayBookings = useMemo(() => {
    return viewBookings
      .filter((booking) => spanOnDate(booking.starts_at, booking.ends_at, date))
      .sort((a, b) => a.starts_at.localeCompare(b.starts_at))
  }, [viewBookings, date])

  const dayOff = useMemo(() => timeOff.filter((item) => spanOnDate(item.starts_at, item.ends_at, date)), [timeOff, date])

  function run(task: () => Promise<{ ok: boolean; message?: string; error?: string }>, close = false) {
    startTransition(async () => {
      const result = await task()
      setToast(result.ok ? (result.message ?? '已更新。') : (result.error ?? '操作失敗。'))
      if (result.ok) {
        if (close) setSelectedId(null)
        if (live) router.refresh()
      }
    })
  }

  function goDay(delta: number) {
    router.push(`/?date=${addDays(date, delta)}`, { scroll: false })
  }

  function noteDragging(active: boolean) {
    draggingRef.current = active
    if (!active) {
      suppressSwipe.current = true
      window.setTimeout(() => {
        suppressSwipe.current = false
      }, 80)
    }
  }

  function onDrop(input: { bookingId: string; dropId: string; minutes: number }) {
    const booking = viewBookings.find((item) => item.id === input.bookingId)
    if (!booking || !desk) return
    if (booking.status === 'completed') {
      setWarningTitle('無法移動')
      setWarning('已完成的預約不能移動。')
      return
    }
    const target = readDrop(input.dropId, booking, date, staff)
    if (!target) return
    if (target.staffId === booking.staff_id && hktDate(booking.starts_at) === target.date && hktMinutes(booking.starts_at) === input.minutes) {
      return
    }
    const starts = hktStamp(target.date, formatClock(input.minutes))
    const ends = new Date(starts.getTime() + booking.duration_minutes * 60 * 1000)
    const problem = findMoveConflict(booking, target.staffId, starts.toISOString(), ends.toISOString(), viewBookings, timeOff, staff)
    if (problem) {
      setWarningTitle('無法移動')
      setWarning(problem)
      return
    }
    const placement: Placement = {
      staff_id: target.staffId,
      staff_name: target.staffName,
      starts_at: starts.toISOString(),
      ends_at: ends.toISOString(),
    }
    setPlacements((current) => ({ ...current, [booking.id]: placement }))
    if (!live) {
      setToast(`預覽：已改到${target.staffName} ${formatWhen(placement.starts_at)}。預覽模式不會寫入資料庫。`)
      return
    }
    startTransition(async () => {
      const result = await moveBooking(booking.id, target.staffId, placement.starts_at)
      if (!result.ok) {
        setPlacements((current) => {
          const next = { ...current }
          delete next[booking.id]
          return next
        })
        setWarningTitle('無法移動')
        setWarning(result.error)
        return
      }
      setToast(`已改到${target.staffName} ${formatWhen(placement.starts_at)}。`)
      router.refresh()
    })
  }

  function openMenu(bookingId: string, point: MenuPoint) {
    if (!desk) return
    setMenu({ bookingId, point, mode: 'actions' })
  }

  function warn(title: string, message: string) {
    setWarningTitle(title)
    setWarning(message)
  }

  function slotConflict(booking: Booking, staffId: string, startsAt: string, endsAt: string, serviceId: string) {
    const draft = { ...booking, service_id: serviceId }
    const sameStart = new Date(startsAt).getTime() === new Date(booking.starts_at).getTime()
    return findMoveConflict(draft, staffId, startsAt, endsAt, viewBookings, timeOff, staff, { allowPast: sameStart })
  }

  function rememberPlace(booking: Booking, staffId: string, staffName: string, startsAt: string, endsAt: string) {
    setPlacements((current) => ({
      ...current,
      [booking.id]: { staff_id: staffId, staff_name: staffName, starts_at: startsAt, ends_at: endsAt },
    }))
  }

  function forgetPlace(id: string) {
    setPlacements((current) => {
      const next = { ...current }
      delete next[id]
      return next
    })
  }

  function pickStaff(booking: Booking, staffId: string) {
    const member = staff.find((item) => item.id === staffId)
    if (!member) return
    if (booking.status === 'completed') {
      setMenu(null)
      warn('無法移動', '已完成的預約不能移動。')
      return
    }
    const problem = slotConflict(booking, staffId, booking.starts_at, booking.ends_at, booking.service_id)
    if (problem) {
      setMenu(null)
      warn('無法儲存', problem.includes('已經有客') ? guestClashMessage(member.name) : problem)
      return
    }
    setMenu(null)
    rememberPlace(booking, staffId, member.name, booking.starts_at, booking.ends_at)
    if (!live) {
      setToast(`預覽：已改到${member.name}。預覽模式不會寫入資料庫。`)
      return
    }
    startTransition(async () => {
      const result = await moveBooking(booking.id, staffId, booking.starts_at)
      if (!result.ok) {
        forgetPlace(booking.id)
        warn('無法儲存', result.error.includes('已經有客') ? guestClashMessage(member.name) : result.error)
        return
      }
      setToast(`已改到${member.name}。`)
      router.refresh()
    })
  }

  function saveEdit(booking: Booking, draft: BookingDraft) {
    const service = services.find((item) => item.id === draft.serviceId)
    const member = staff.find((item) => item.id === draft.staffId)
    if (!service || !member || !isValidDate(draft.date) || !/^(?:[01]\d|2[0-3]):[0-5]\d$/.test(draft.time)) {
      warn('無法儲存', '預約資料不正確。')
      return
    }
    const [hour, minute] = draft.time.split(':').map(Number)
    if (minute % 30 !== 0) {
      warn('無法儲存', '時間要落在每半小時。')
      return
    }
    const starts = hktStamp(draft.date, `${formatClock(hour * 60 + minute)}`)
    const ends = new Date(starts.getTime() + service.duration_minutes * 60 * 1000)
    if (
      booking.status === 'completed' &&
      (draft.staffId !== booking.staff_id ||
        draft.serviceId !== booking.service_id ||
        starts.getTime() !== new Date(booking.starts_at).getTime())
    ) {
      warn('無法移動', '已完成的預約不能移動。')
      return
    }
    const problem = slotConflict(booking, draft.staffId, starts.toISOString(), ends.toISOString(), draft.serviceId)
    if (problem) {
      warn('無法儲存', problem.includes('已經有客') ? guestClashMessage(member.name) : problem)
      return
    }
    const notes = draft.notes.trim().slice(0, 500)
    const onlySlot =
      booking.status !== 'completed' &&
      draft.guestName.trim() === booking.guest_name &&
      draft.guestPhone.trim() === booking.guest_phone &&
      draft.serviceId === booking.service_id &&
      notes === (booking.notes ?? '').trim()
    rememberPlace(booking, draft.staffId, member.name, starts.toISOString(), ends.toISOString())
    if (!live) {
      setEdit(null)
      setToast('預覽模式不會寫入資料庫。')
      return
    }
    startTransition(async () => {
      const result = onlySlot
        ? await moveBooking(booking.id, draft.staffId, starts.toISOString())
        : await updateBooking({
            id: booking.id,
            guestName: draft.guestName,
            guestPhone: draft.guestPhone,
            serviceId: draft.serviceId,
            staffId: draft.staffId,
            startsAt: starts.toISOString(),
            notes,
          })
      if (!result.ok) {
        forgetPlace(booking.id)
        warn('無法儲存', result.error.includes('已經有客') ? guestClashMessage(member.name) : result.error)
        return
      }
      setEdit(null)
      setMenu(null)
      setToast(result.message)
      router.refresh()
    })
  }

  function confirmCancel(booking: Booking) {
    setMenu(null)
    setSelectedId(null)
    setGone((current) => [...current, booking.id])
    if (!live) {
      setToast('預覽：預約已從日曆消失。預覽模式不會寫入資料庫。')
      return
    }
    startTransition(async () => {
      const result = await setBookingStatus(booking.id, 'cancelled')
      if (!result.ok) {
        setGone((current) => current.filter((id) => id !== booking.id))
        warn('無法儲存', result.error)
        return
      }
      setToast('已取消。')
      router.refresh()
    })
  }

  const menuBooking = viewBookings.find((booking) => booking.id === menu?.bookingId) ?? null
  const editBooking = viewBookings.find((booking) => booking.id === edit?.bookingId) ?? null

  return (
    <div>
      <div className="mb-3 flex flex-wrap items-center gap-3 text-xs text-ash">
        <span className="inline-flex items-center gap-2">
          <i className="inline-block h-3 w-3 rounded-[4px] border border-dashed border-sage/50 bg-white shadow-sm" /> 待確認
        </span>
        <span className="inline-flex items-center gap-2">
          <i className="inline-block h-3 w-3 rounded-[4px] bg-white shadow-sm" /> 已確認
        </span>
        <span className="inline-flex items-center gap-2">
          <i className="inline-block h-3 w-3 rounded-[4px] bg-ember-850 shadow-sm" /> 已完成
        </span>
        {staff.map((member) => (
          <span key={member.id} className="inline-flex items-center gap-1.5">
            <i className="inline-block h-3 w-[3px] rounded-full" style={{ backgroundColor: staffTint(member.id) }} />
            {member.name}
          </span>
        ))}
        <span>橫列是時間，09:00–22:00，每格 30 分鐘。灰色沒有更表，不能拖預約進去。電腦右鍵預約開選單，手機長按一秒。拖動仍然可以改時間或換師傅。</span>
        <button type="button" className="btn px-3 py-1.5 lg:hidden" aria-pressed={overview} onClick={() => setOverview((value) => !value)}>
          {overview ? '返回單日' : '七日總覽'}
        </button>
      </div>

      {toast ? (
        <p className="mb-3 rounded-2xl border border-bronze-500/30 bg-ember-850 px-4 py-3 text-sm text-candle">{toast}</p>
      ) : null}

      <div className="flex flex-col">
      <div
        className={overview ? 'hidden' : 'order-1 lg:order-2'}
        data-day-swipe
        onTouchStart={(event) => {
            const touch = event.changedTouches[0]
            const scroller = event.currentTarget.querySelector<HTMLElement>('[data-hscroll]')
            swipe.current = {
              x: touch.clientX,
              y: touch.clientY,
              left: scroller?.scrollLeft ?? 0,
              inside: !!scroller && scroller.contains(event.target as Node),
            }
          }}
          onTouchEnd={(event) => {
            const origin = swipe.current
            swipe.current = null
            if (!origin) return
            const touch = event.changedTouches[0]
            const dx = touch.clientX - origin.x
            const dy = touch.clientY - origin.y
            if (draggingRef.current || suppressSwipe.current) {
              swiped.current = true
              return
            }
            if (Math.abs(dx) < 56 || Math.abs(dx) < Math.abs(dy) * 1.2) return
            const scroller = event.currentTarget.querySelector<HTMLElement>('[data-hscroll]')
            if (origin.inside && scroller && scroller.scrollWidth > scroller.clientWidth + 4) {
              const moved = Math.abs(scroller.scrollLeft - origin.left) > 6
              if (moved) return
              const atStart = scroller.scrollLeft <= 2
              const atEnd = scroller.scrollLeft + scroller.clientWidth >= scroller.scrollWidth - 2
              if (dx > 0 && !atStart) return
              if (dx < 0 && !atEnd) return
            }
            swiped.current = true
            goDay(dx < 0 ? 1 : -1)
          }}
          onClickCapture={(event) => {
            if (!swiped.current) return
            swiped.current = false
            event.preventDefault()
            event.stopPropagation()
          }}
        >
          <p className="sr-only" aria-live="polite">
            {formatDayLabel(date)}
          </p>
          <nav className="mb-3 grid grid-cols-7 gap-1 lg:hidden" aria-label="選擇日子">
            {days.map((day, index) => {
              const active = day === date
              return (
                <Link
                  key={day}
                  scroll={false}
                  href={`/?date=${day}`}
                  className={`rounded-xl px-1 py-1.5 text-center ${active ? 'bg-white text-ink shadow-sm' : 'text-ash'}`}
                >
                  <span className="block text-[10px]">{WEEKDAYS[index]}</span>
                  <span className="mt-0.5 block text-sm font-medium tabular-nums">
                    {Number(day.slice(8))}
                    {day === todayHkt() ? <span className="mx-auto mt-0.5 block h-0.5 w-4 rounded-full bg-sage" /> : null}
                  </span>
                </Link>
              )
            })}
          </nav>
          <p className="mb-2 text-center text-xs text-ash lg:hidden">左右滑動切換日子。長按預約一秒開選單。</p>
          <h2 className="mb-2 hidden text-sm text-ash lg:mt-6 lg:block">{formatDayLabel(date)} · 拖到另一格改時間，拖到另一欄換師傅</h2>
          {staff.length === 0 ? (
            <p className="rounded-2xl border border-dashed border-ember-700 px-4 py-8 text-center text-sm text-ash">沒有可顯示的師傅。</p>
          ) : (
            <CalendarDnd bookings={viewBookings} enabled={desk} onDrop={onDrop} onDragging={noteDragging}>
              <div className="panel overflow-hidden">
                <div data-hscroll className="overflow-x-auto" style={{ overscrollBehaviorX: 'contain' }}>
                  <div className="flex w-max min-w-full lg:w-full">
                    <TimeGutter />
                    {staff.map((member, index) => (
                      <WeekColumn
                        key={member.id}
                        className="w-24 shrink-0 lg:w-auto lg:min-w-[4.75rem] lg:flex-1"
                        title={member.name}
                        accent={staffTint(member.id)}
                        date={date}
                        dropId={`staff:${member.id}`}
                        canDrag={desk}
                        focused={false}
                        today={false}
                        nowMinutes={nowMinutes}
                        showNow={date === today}
                        nowLabel={index === 0}
                        bookings={placedBookings(viewBookings, date, member.id)}
                        timeOff={placedTimeOff(timeOff, date, member.id)}
                        closed={offSpans(effectiveSlots(member, date))}
                        showStaff={false}
                        selectedId={selectedId}
                        onSelect={setSelectedId}
                        onMenu={desk ? openMenu : undefined}
                      />
                    ))}
                  </div>
                </div>
              </div>
            </CalendarDnd>
          )}
      </div>

      <div className={overview ? 'order-1' : 'order-2 hidden lg:order-1 lg:block'}>
        <p className="mb-2 text-center text-xs text-ash lg:hidden">左右滑動查看星期一至日。</p>
        <p className="mb-2 hidden text-sm text-ash lg:block">拖到其他日子或時間會改期，師傅維持不變。</p>
        <CalendarDnd bookings={viewBookings} enabled={desk} onDrop={onDrop} onDragging={noteDragging}>
          <div className="panel overflow-hidden">
            <div ref={weekRef} className="overflow-x-auto lg:overflow-x-hidden">
              <div className="flex w-max min-w-full lg:w-full">
                <TimeGutter />
                {days.map((day, index) => (
                  <WeekColumn
                    key={day}
                    className="w-[min(82vw,18rem)] shrink-0 lg:w-auto lg:min-w-0 lg:shrink lg:flex-1"
                    title={WEEKDAYS[index]}
                    dayNumber={Number(day.slice(8))}
                    href={`/?date=${day}`}
                    date={day}
                    dropId={`day:${day}`}
                    canDrag={desk}
                    focused={day === date}
                    today={day === today}
                    nowMinutes={nowMinutes}
                    showNow={day === today}
                    bookings={placedBookings(viewBookings, day)}
                    timeOff={placedTimeOff(timeOff, day)}
                    closed={offSpans(columnOnTimes(staff, day))}
                    showStaff
                    selectedId={selectedId}
                    onSelect={setSelectedId}
                    onMenu={desk ? openMenu : undefined}
                  />
                ))}
              </div>
            </div>
          </div>
        </CalendarDnd>
      </div>
      </div>

      <section className="mt-6">
        <h2 className="mb-2 text-sm text-ash">當日名單 · {formatDayLabel(date)}</h2>
        {dayBookings.length === 0 && dayOff.length === 0 ? (
          <p className="rounded-2xl border border-dashed border-ember-700 px-4 py-8 text-center text-sm text-ash">這一天還沒有預約。</p>
        ) : (
          <ul className="divide-y divide-black/5 overflow-hidden rounded-xl border border-black/5 bg-white shadow-sm">
            {dayOff.map((item) => (
              <li key={item.id} className="bg-ember-900/40 px-4 py-3 text-sm text-ash">
                {formatHktTime(item.starts_at)}–{formatHktTime(item.ends_at)} · {item.staff_name} 放假
                {item.reason ? ` · ${item.reason}` : ''}
              </li>
            ))}
            {dayBookings.map((booking) => (
              <li key={booking.id}>
                <DayBookingRow booking={booking} desk={desk} onOpen={() => setSelectedId(booking.id)} onMenu={(point) => openMenu(booking.id, point)} />
              </li>
            ))}
          </ul>
        )}
      </section>

      {menu && menuBooking ? (
        <BookingMenu
          point={menu.point}
          booking={menuBooking}
          staff={staff}
          mode={menu.mode}
          onClose={() => setMenu(null)}
          onEdit={() => {
            setEdit({ bookingId: menuBooking.id, focus: 'all' })
            setMenu(null)
          }}
          onTime={() => {
            setEdit({ bookingId: menuBooking.id, focus: 'time' })
            setMenu(null)
          }}
          onShowStaff={() => setMenu({ ...menu, mode: 'pick-staff' })}
          onPickStaff={(staffId) => pickStaff(menuBooking, staffId)}
          onAskCancel={() => setMenu({ ...menu, mode: 'confirm-cancel' })}
          onConfirmCancel={() => confirmCancel(menuBooking)}
          onComplete={() => {
            setMenu(null)
            run(() => setBookingStatus(menuBooking.id, 'completed'))
          }}
        />
      ) : null}

      {edit && editBooking ? (
        <BookingEditModal
          booking={editBooking}
          services={services}
          staff={staff}
          focus={edit.focus}
          pending={pending}
          onClose={() => setEdit(null)}
          onSave={(draft) => saveEdit(editBooking, draft)}
        />
      ) : null}

      {warning ? (
        <div className="fixed inset-0 z-[95] flex items-center justify-center p-4" role="alertdialog" aria-modal="true" aria-labelledby="move-warning-title">
          <button type="button" className="scrim absolute inset-0" aria-label="關閉警告" onClick={() => setWarning(null)} />
          <div className="panel relative z-10 w-full max-w-sm p-6">
            <h2 id="move-warning-title" className="font-display text-3xl text-ink">
              {warningTitle}
            </h2>
            <p className="mt-3 text-sm leading-6">{warning}</p>
            <button type="button" className="btn btn-solid mt-6 w-full" onClick={() => setWarning(null)}>
              知道了
            </button>
          </div>
        </div>
      ) : null}

      {selected ? (
        <BookingPanel
          booking={selected}
          desk={desk}
          live={live}
          pending={pending}
          onClose={() => setSelectedId(null)}
          onStatus={(status) => run(() => setBookingStatus(selected.id, status), status === 'cancelled')}
          onResend={() => run(() => resendWhatsApp(selected.id))}
        />
      ) : null}
    </div>
  )
}

function TimeGutter() {
  const ticks = Array.from({ length: (VIEW_END - VIEW_START) / 30 + 1 }, (_, index) => VIEW_START + index * 30)
  return (
    <div className="sticky left-0 z-30 w-[3.25rem] shrink-0 bg-ember-900">
      <div className="h-16 border-b border-r border-ember-700" />
      <div className="relative border-r border-ember-700" style={{ height: GRID_PX }}>
        {ticks.map((minutes) => (
          <span
            key={minutes}
            className={`absolute right-1.5 text-[10px] font-medium tabular-nums leading-none ${minutes % 60 === 0 ? 'text-cream-muted' : 'text-ash/70'}`}
            style={{ top: minutes === VIEW_END ? GRID_PX - 12 : minutesToY(minutes) + 2 }}
          >
            {formatClock(minutes)}
          </span>
        ))}
      </div>
    </div>
  )
}

function WeekColumn({
  className,
  title,
  dayNumber,
  href,
  date,
  focused,
  today,
  nowMinutes,
  showNow,
  nowLabel = true,
  dropId,
  canDrag,
  bookings,
  timeOff,
  closed,
  showStaff,
  selectedId,
  onSelect,
  onMenu,
  accent,
}: {
  className: string
  title: string
  dayNumber?: number
  href?: string
  date: string
  focused: boolean
  today: boolean
  nowMinutes: number
  showNow: boolean
  nowLabel?: boolean
  dropId: string
  canDrag: boolean
  bookings: ReturnType<typeof placedBookings>
  timeOff: ReturnType<typeof placedTimeOff>
  closed: { start: number; end: number }[]
  showStaff: boolean
  selectedId: string | null
  onSelect: (id: string) => void
  onMenu?: (bookingId: string, point: MenuPoint) => void
  accent?: string
}) {
  const nowTop = showNow && nowMinutes >= VIEW_START && nowMinutes <= VIEW_END ? minutesToY(nowMinutes) : null
  const header = (
    <div className="flex h-16 flex-col items-center justify-center px-1">
      {accent ? <i className="mb-1 h-[3px] w-6 rounded-full" style={{ backgroundColor: accent }} /> : null}
      <span className={`max-w-full truncate text-[11px] ${focused ? 'font-medium text-ink' : 'text-ash'}`}>{title}</span>
      {dayNumber != null ? (
        <span className="mt-1 flex flex-col items-center text-sm font-medium tabular-nums text-ink">
          {dayNumber}
          {today ? <span className="mt-0.5 h-0.5 w-4 rounded-full bg-sage" /> : null}
        </span>
      ) : null}
    </div>
  )

  return (
    <div data-day={date} className={`border-l border-black/5 ${className}`}>
      <div className={`border-b border-black/5 ${focused ? 'border-t-2 border-t-sage' : 'border-t-2 border-t-transparent'}`}>
        {href ? (
          <Link scroll={false} href={href} className="block hover:bg-ember-800/80" aria-current={focused ? 'date' : undefined}>
            {header}
          </Link>
        ) : (
          header
        )}
      </div>
      <DropColumn id={dropId} style={gridStyle}>
        {closed.map((span) => (
          <div
            key={`${span.start}-${span.end}`}
            className="pointer-events-none absolute inset-x-0 z-0 bg-ink/[0.06]"
            style={{ top: minutesToY(span.start), height: minutesToY(span.end) - minutesToY(span.start), pointerEvents: 'none' }}
            aria-hidden
          />
        ))}
        {timeOff.map((item) => {
          const box = visibleBox(item)
          if (!box) return null
          return (
            <div
              key={item.id}
              className="pointer-events-none absolute z-0 bg-[repeating-linear-gradient(-45deg,transparent,transparent_6px,rgba(138,126,114,0.22)_6px,rgba(138,126,114,0.22)_7px)]"
              style={{
                top: box.top,
                height: box.height,
                left: `calc(${(item.lane / item.lanes) * 100}% + 1px)`,
                width: `calc(${100 / item.lanes}% - 2px)`,
                pointerEvents: 'none',
              }}
            >
              <p className="truncate px-1 pt-0.5 text-[10px] text-ash">
                {showStaff ? `${item.staff_name} 放假` : '放假'}
                {box.height > 36 && item.reason ? ` · ${item.reason}` : ''}
              </p>
            </div>
          )
        })}
        {nowTop != null ? (
          <div className="pointer-events-none absolute inset-x-0 z-20 border-t border-red-400/80" style={{ top: nowTop }}>
            {nowLabel ? <span className="absolute -top-2 left-1 text-[10px] text-red-300">現在</span> : null}
          </div>
        ) : null}
        {bookings.map((booking) => {
          const box = visibleBox(booking)
          if (!box) return null
          return (
            <DragCard
              key={booking.id}
              id={booking.id}
              disabled={!canDrag || booking.status === 'completed' || booking.status === 'cancelled'}
              onClick={() => onSelect(booking.id)}
              onMenu={onMenu ? (point) => onMenu(booking.id, point) : undefined}
              title={`${booking.staff_name} · ${booking.guest_name} · ${booking.service_name}`}
              className={`absolute z-10 overflow-hidden rounded-xl bg-white py-0.5 pl-2 pr-1 text-left text-[11px] leading-tight shadow-sm ${statusClass(booking.status, booking.id === selectedId)}`}
              style={{
                top: box.top + 1,
                height: box.height,
                left: `calc(${(booking.lane / booking.lanes) * 100}% + 2px)`,
                width: `calc(${100 / booking.lanes}% - 4px)`,
              }}
            >
              <span className="absolute inset-y-0 left-0 w-[3px]" style={{ backgroundColor: staffTint(booking.staff_id) }} aria-hidden />
              <p className="truncate font-medium">{booking.guest_name}</p>
              {box.height >= 36 ? <p className="truncate">{STATUS_LABEL[booking.status]}</p> : null}
              {box.height >= 52 ? <p className="truncate font-normal text-cream-muted">{booking.service_name}</p> : null}
            </DragCard>
          )
        })}
      </DropColumn>
    </div>
  )
}

function readDrop(dropId: string, booking: Booking, focusedDate: string, staff: CalendarStaff[]) {
  if (dropId.startsWith('staff:')) {
    const staffId = dropId.slice('staff:'.length)
    const member = staff.find((item) => item.id === staffId)
    if (!member) return null
    return { staffId, staffName: member.name, date: focusedDate }
  }
  if (dropId.startsWith('day:')) {
    return { staffId: booking.staff_id, staffName: booking.staff_name, date: dropId.slice('day:'.length) }
  }
  return null
}

function DayBookingRow({
  booking,
  desk,
  onOpen,
  onMenu,
}: {
  booking: Booking
  desk: boolean
  onOpen: () => void
  onMenu: (point: MenuPoint) => void
}) {
  const press = usePressMenu(desk, onMenu)
  return (
    <button
      type="button"
      onClick={(event) => {
        if (press.consumeClick(event)) return
        onOpen()
      }}
      className="flex w-full flex-wrap items-baseline gap-x-3 gap-y-1 px-4 py-3 text-left text-sm hover:bg-ember-800"
      style={{ WebkitTouchCallout: 'none' }}
      onContextMenu={press.onContextMenu}
      onPointerDown={press.onPointerDown}
      onPointerMove={press.onPointerMove}
      onPointerUp={press.onPointerUp}
      onPointerCancel={press.onPointerCancel}
    >
      <span className="num w-28">
        {formatHktTime(booking.starts_at)}–{formatHktTime(booking.ends_at)}
      </span>
      <span className="inline-flex items-center gap-1.5 font-medium">
        <i className="inline-block h-3 w-[3px] rounded-full" style={{ backgroundColor: staffTint(booking.staff_id) }} />
        {booking.staff_name}
      </span>
      <span>{booking.guest_name}</span>
      <span className="text-cream-muted">{booking.service_name}</span>
      <span className="ml-auto text-xs text-ash">{STATUS_LABEL[booking.status]}</span>
    </button>
  )
}

function BookingPanel({
  booking,
  desk,
  live,
  pending,
  onClose,
  onStatus,
  onResend,
}: {
  booking: Booking
  desk: boolean
  live: boolean
  pending: boolean
  onClose: () => void
  onStatus: (status: BookingStatus) => void
  onResend: () => void
}) {
  const phone = normalizePhone(booking.guest_phone)

  return (
    <div className="fixed inset-0 z-40">
      <button type="button" className="scrim absolute inset-0" aria-label="關閉" onClick={onClose} />
      <aside className="absolute inset-y-0 right-0 flex w-full max-w-md flex-col overflow-y-auto border-l border-black/5 bg-white p-6 shadow-sm">
        <div className="flex items-start justify-between gap-4">
          <div>
            <p className="text-xs tracking-[0.18em] text-ash">{STATUS_LABEL[booking.status]}</p>
            <h2 className="mt-1 text-3xl font-semibold tracking-tight">{booking.guest_name}</h2>
          </div>
          <button type="button" className="btn" onClick={onClose}>
            關閉
          </button>
        </div>

        <dl className="mt-6 space-y-4 text-sm">
          <div>
            <dt className="text-ash">師傅</dt>
            <dd className="mt-1 text-base">
              {booking.staff_name}
              {booking.auto_assigned ? <span className="ml-2 text-xs text-bronze-300">系統分配</span> : null}
            </dd>
          </div>
          <div>
            <dt className="text-ash">客人電話</dt>
            <dd className="mt-1 flex gap-3">
              <a className="text-candle underline-offset-4 hover:underline" href={`tel:${booking.guest_phone}`}>
                {booking.guest_phone}
              </a>
              {phone ? (
                <a className="text-bronze-300 underline-offset-4 hover:underline" href={`https://wa.me/${phone}`} target="_blank" rel="noreferrer">
                  WhatsApp
                </a>
              ) : null}
            </dd>
          </div>
          <div>
            <dt className="text-ash">服務</dt>
            <dd className="mt-1">
              {booking.service_name}
              <span className="text-cream-muted">
                {' '}
                · {booking.duration_minutes} 分鐘 · <span className="num">{hkd(booking.price)}</span>
              </span>
            </dd>
          </div>
          <div>
            <dt className="text-ash">時間</dt>
            <dd className="mt-1">
              {formatDayLabel(hktDate(booking.starts_at))} {formatHktTime(booking.starts_at)} – {formatHktTime(booking.ends_at)}（香港時間）
            </dd>
          </div>
          {booking.notes ? (
            <div>
              <dt className="text-ash">備註</dt>
              <dd className="mt-1 whitespace-pre-wrap">{booking.notes}</dd>
            </div>
          ) : null}
        </dl>

        {desk ? (
          <div className="mt-8 space-y-3">
            {!live ? <p className="text-sm text-ash">預覽模式不會寫入資料庫，也不會發送 WhatsApp。</p> : null}
            {booking.status === 'pending' ? (
              <>
                <p className="text-sm text-ash">客人未撳電郵連結時，職員都可以在這裡確認。確認後連結會失效。</p>
                <button type="button" className="btn btn-solid w-full" disabled={!live || pending} onClick={() => onStatus('confirmed')}>
                  確認並發送 WhatsApp
                </button>
              </>
            ) : null}
            {booking.status === 'confirmed' ? (
              <>
                <button type="button" className="btn w-full" disabled={!live || pending} onClick={() => onStatus('completed')}>
                  標記完成
                </button>
                <button type="button" className="btn w-full" disabled={!live || pending} onClick={onResend}>
                  補發 WhatsApp
                </button>
              </>
            ) : null}
            {booking.status !== 'cancelled' && booking.status !== 'completed' ? (
              <button type="button" className="btn w-full" disabled={!live || pending} onClick={() => onStatus('cancelled')}>
                取消預約
              </button>
            ) : null}
            {live && booking.status === 'pending' ? (
              <p className="text-xs leading-5 text-ash">確認後會通知店舖。若已設定 WhatsApp Cloud API，也會通知客人。</p>
            ) : null}
          </div>
        ) : (
          <p className="mt-8 text-sm text-ash">這是你的日程。狀態由接待或管理員更新。</p>
        )}
      </aside>
    </div>
  )
}
