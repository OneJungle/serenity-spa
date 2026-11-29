import { BookingRealtime } from '@/components/booking-realtime'
import { DayCalendar } from '@/components/day-calendar'
import { DayToolbar } from '@/components/day-toolbar'
import { MonthCalendar } from '@/components/month-calendar'
import { RosterInbox, type RosterNotice } from '@/components/roster-inbox'
import { Shell } from '@/components/shell'
import { buildDemoWeek } from '@/lib/demo'
import { supabaseEnv } from '@/lib/env'
import { humanError } from '@/lib/errors'
import type { CalendarStaff } from '@/lib/move'
import { ROSTER, SERVICES } from '@/lib/roster'
import { requireSession } from '@/lib/session'
import { calendarSlots, readSlotMap, type SlotMap } from '@/lib/shifts'
import { addDays, dayRange, hktDate, isValidDate, mondayOf, monthWeeks, todayHkt, weekDates } from '@/lib/time'
import type { Booking, BookingStatus, WeeklySchedule } from '@/lib/types'

export const dynamic = 'force-dynamic'

type RawBooking = {
  id: string
  guest_name: string
  guest_phone: string
  service_id: string
  staff_id: string
  starts_at: string
  ends_at: string
  status: BookingStatus
  auto_assigned: boolean
  notes?: string | null
  service:
    | { name: string; price: number | string; duration_minutes: number }
    | { name: string; price: number | string; duration_minutes: number }[]
    | null
  staff: { name: string } | { name: string }[] | null
}

function one<T>(value: T | T[] | null | undefined): T | null {
  if (!value) return null
  return Array.isArray(value) ? (value[0] ?? null) : value
}

function linksOf(value: { service_id: string } | { service_id: string }[] | null): string[] {
  if (!value) return []
  const rows = Array.isArray(value) ? value : [value]
  return rows.map((row) => row.service_id)
}

function mergeStaff(
  rows: Array<{
    id: string
    name: string
    weekly_schedule: WeeklySchedule | null
    staff_services: { service_id: string } | { service_id: string }[] | null
  }>,
  bookings: Booking[],
): CalendarStaff[] {
  const map = new Map<string, CalendarStaff>()
  for (const row of rows) {
    map.set(row.id, {
      id: row.id,
      name: row.name,
      weekly_schedule: row.weekly_schedule ?? {},
      serviceIds: linksOf(row.staff_services),
    })
  }
  for (const booking of bookings) {
    if (!map.has(booking.staff_id)) {
      map.set(booking.staff_id, {
        id: booking.staff_id,
        name: booking.staff_name,
        weekly_schedule: {},
        serviceIds: [],
      })
    }
  }
  return [...map.values()].sort((a, b) => a.name.localeCompare(b.name, 'en'))
}

function rosterMissing(message: string): boolean {
  const text = message.toLowerCase()
  return text.includes('roster_weeks')
}

type RosterRow = {
  staff_id: string
  week_start: string
  slots: unknown
  status?: string | null
  approved_slots?: unknown
}

function liveWeek(rows: RosterRow[], staffId: string, weekStart: string): SlotMap | null {
  const row = rows.find((item) => item.staff_id === staffId && item.week_start === weekStart)
  if (!row) return null
  const slots = readSlotMap(row.slots, weekStart)
  const approved = row.approved_slots == null ? null : readSlotMap(row.approved_slots, weekStart)
  return calendarSlots(row.status, slots, approved)
}

export default async function HomePage({ searchParams }: { searchParams: { date?: string; view?: string } }) {
  const date = isValidDate(searchParams.date) ? searchParams.date : todayHkt()
  const days = weekDates(date)
  const weeks = monthWeeks(date)

  if (!supabaseEnv()) {
    if (searchParams.view === 'month') {
      return (
        <Shell email="preview@one-j.example" profile={{ role: 'admin', staff_id: null, display_name: '預覽' }} preview wide>
          <MonthCalendar anchor={date} staff={ROSTER} counts={{}} />
        </Shell>
      )
    }
    const demo = buildDemoWeek(date)
    return (
      <Shell email="preview@one-j.example" profile={{ role: 'admin', staff_id: null, display_name: '預覽' }} preview wide>
        <DayToolbar date={date} total={demo.bookings.length} pending={demo.bookings.filter((item) => item.status === 'pending').length} desk />
        <DayCalendar date={date} bookings={demo.bookings} timeOff={demo.timeOff} staff={demo.staff} services={SERVICES} desk live={false} />
      </Shell>
    )
  }

  const { user, profile, supabase } = await requireSession()
  if (!profile) {
    return (
      <Shell email={user.email ?? ''} profile={null}>
        <p className="panel px-6 py-8 text-sm leading-6">
          這個帳號還沒有角色。請用 service role 在 profiles 表加入 admin、receptionist 或 therapist。師傅帳號必須連到 staff_id。
        </p>
      </Shell>
    )
  }

  const desk = profile.role === 'admin' || profile.role === 'receptionist'
  const month = searchParams.view === 'month' && desk
  const span = month ? weeks.flat() : days
  const range = { start: dayRange(span[0]).start, end: dayRange(span[span.length - 1]).end }
  const weekStarts = (month ? weeks : [days]).map((week) => week[0])

  const bookingColumns =
    'id, guest_name, guest_phone, service_id, staff_id, starts_at, ends_at, status, auto_assigned, service:services(name, price, duration_minutes), staff:staff(name)'

  const role = profile.role
  const ownStaffId = profile.staff_id

  function bookingsQuery(withNotes: boolean) {
    let query = supabase
      .from('bookings')
      .select(withNotes ? bookingColumns.replace('guest_phone,', 'guest_phone, notes,') : bookingColumns)
      .lt('starts_at', range.end)
      .gt('ends_at', range.start)
      .order('starts_at')
    if (role === 'therapist') {
      query = query.eq('staff_id', ownStaffId ?? '00000000-0000-0000-0000-000000000000')
    }
    return query
  }

  let timeOffQuery = supabase
    .from('time_off')
    .select('id, staff_id, starts_at, ends_at, reason, staff:staff(name)')
    .lt('starts_at', range.end)
    .gt('ends_at', range.start)

  let staffQuery = supabase.from('staff').select('id, name, weekly_schedule, staff_services(service_id)').eq('active', true).order('name')

  if (profile.role === 'therapist') {
    const staffId = profile.staff_id ?? '00000000-0000-0000-0000-000000000000'
    timeOffQuery = timeOffQuery.eq('staff_id', staffId)
    staffQuery = staffQuery.eq('id', staffId)
  }

  const rosterQuery = supabase.from('roster_weeks').select('staff_id, week_start, slots, status, approved_slots').in('week_start', weekStarts)
  const pendingQuery =
    profile.role === 'admin'
      ? supabase
          .from('roster_weeks')
          .select('staff_id, week_start, slots, submitted_at, staff:staff(name)')
          .eq('status', 'pending')
          .gte('week_start', addDays(mondayOf(todayHkt()), -7))
          .order('submitted_at', { ascending: true })
      : Promise.resolve({ data: [] as unknown[], error: null })
  await supabase.rpc('expire_unconfirmed_bookings')
  let bookingsResult = await bookingsQuery(true)
  if (bookingsResult.error?.message.toLowerCase().includes('notes')) {
    bookingsResult = await bookingsQuery(false)
  }
  const servicesQuery = supabase.from('services').select('id, name, duration_minutes').eq('active', true).order('duration_minutes')
  const [timeOffResult, staffResult, rosterResult, pendingResult, servicesResult] = await Promise.all([
    timeOffQuery,
    staffQuery,
    rosterQuery,
    pendingQuery,
    servicesQuery,
  ])
  if (bookingsResult.error || timeOffResult.error || staffResult.error) {
    const message = humanError(
      bookingsResult.error?.message || timeOffResult.error?.message || staffResult.error?.message || '',
    )
    return (
      <Shell email={user.email ?? ''} profile={profile}>
        <p className="panel px-6 py-8 text-sm">{message}</p>
      </Shell>
    )
  }

  const bookings = ((bookingsResult.data ?? []) as unknown as RawBooking[]).flatMap((row) => {
    const service = one(row.service)
    const staff = one(row.staff)
    if (!service || !staff) return []
    const booking: Booking = {
      id: row.id,
      guest_name: row.guest_name,
      guest_phone: row.guest_phone,
      service_id: row.service_id,
      staff_id: row.staff_id,
      staff_name: staff.name,
      service_name: service.name,
      price: Number(service.price),
      duration_minutes: service.duration_minutes,
      starts_at: row.starts_at,
      ends_at: row.ends_at,
      status: row.status,
      auto_assigned: row.auto_assigned,
      notes: row.notes ?? '',
    }
    return [booking]
  })

  const timeOff = ((timeOffResult.data ?? []) as Array<{
    id: string
    staff_id: string
    starts_at: string
    ends_at: string
    reason: string
    staff: { name: string } | { name: string }[] | null
  }>).map((row) => ({
    id: row.id,
    staff_id: row.staff_id,
    staff_name: one(row.staff)?.name ?? '師傅',
    starts_at: row.starts_at,
    ends_at: row.ends_at,
    reason: row.reason,
  }))

  const rosterRows =
    rosterResult.error && rosterMissing(rosterResult.error.message)
      ? []
      : ((rosterResult.data ?? []) as RosterRow[])
  if (rosterResult.error && !rosterMissing(rosterResult.error.message)) {
    return (
      <Shell email={user.email ?? ''} profile={profile}>
        <p className="panel px-6 py-8 text-sm">{humanError(rosterResult.error.message)}</p>
      </Shell>
    )
  }

  const staff = mergeStaff(
    (staffResult.data ?? []) as Array<{
      id: string
      name: string
      weekly_schedule: WeeklySchedule | null
      staff_services: { service_id: string } | { service_id: string }[] | null
    }>,
    bookings,
  ).map((member) => ({
    ...member,
    published: liveWeek(rosterRows, member.id, days[0]),
  }))

  const counts: Record<string, number> = {}
  for (const booking of bookings) {
    if (booking.status === 'cancelled') continue
    const day = hktDate(booking.starts_at)
    counts[day] = (counts[day] ?? 0) + 1
  }

  const inbox: RosterNotice[] =
    pendingResult.error && rosterMissing(pendingResult.error.message)
      ? []
      : ((pendingResult.data ?? []) as Array<{
          staff_id: string
          week_start: string
          slots: unknown
          staff: { name: string } | { name: string }[] | null
        }>).map((row) => ({
          staffId: row.staff_id,
          name: one(row.staff)?.name ?? '師傅',
          weekStart: row.week_start,
          slots: readSlotMap(row.slots, row.week_start),
        }))

  return (
    <Shell email={user.email ?? ''} profile={profile} wide>
      <BookingRealtime staffId={profile.role === 'therapist' ? profile.staff_id : null} />
      {rosterResult.error ? (
        <p className="mb-3 rounded-2xl border border-bronze-500/30 px-4 py-3 text-sm text-candle">
          更表審批尚未寫入資料庫，日曆暫時沿用每位師傅的標準更表。
        </p>
      ) : null}
      {pendingResult.error && !rosterMissing(pendingResult.error.message) ? (
        <p className="mb-3 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">{humanError(pendingResult.error.message)}</p>
      ) : (
        <RosterInbox items={inbox} />
      )}
      {month ? (
        <MonthCalendar
          anchor={date}
          counts={counts}
          staff={staff.map((member) => ({
            id: member.id,
            name: member.name,
            weekly_schedule: member.weekly_schedule,
            publishedByWeek: Object.fromEntries(
              weekStarts.flatMap((start) => {
                const published = liveWeek(rosterRows, member.id, start)
                return published ? [[start, published]] : []
              }),
            ),
          }))}
        />
      ) : (
        <>
          <DayToolbar
            date={date}
            total={bookings.filter((item) => item.status !== 'cancelled').length}
            pending={bookings.filter((item) => item.status === 'pending').length}
            desk={desk}
          />
          <DayCalendar
            date={date}
            bookings={bookings}
            timeOff={timeOff}
            staff={staff}
            services={
              servicesResult.error
                ? SERVICES.map((service) => ({ id: service.id, name: service.name, duration_minutes: service.duration_minutes }))
                : ((servicesResult.data ?? []) as Array<{ id: string; name: string; duration_minutes: number }>)
            }
            desk={desk}
            live
          />
        </>
      )}
    </Shell>
  )
}
