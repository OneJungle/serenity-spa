import { chooseStaff } from './availability'
import { ROSTER, SERVICES } from './roster'
import { addDays, dayRange, hktStamp, shiftFor, todayHkt, weekDates } from './time'
import { SERVICE_60, SERVICE_90, type Booking, type BookingStatus, type TimeOff } from './types'

const serviceById = new Map(SERVICES.map((service) => [service.id, service]))

function booking(
  id: string,
  guest: string,
  phone: string,
  staffId: string,
  serviceId: string,
  start: Date,
  status: BookingStatus,
  auto: boolean,
): Booking {
  const staff = ROSTER.find((member) => member.id === staffId)!
  const service = serviceById.get(serviceId)!
  return {
    id,
    guest_name: guest,
    guest_phone: phone,
    service_id: serviceId,
    staff_id: staffId,
    staff_name: staff.name,
    service_name: service.name,
    price: service.price,
    duration_minutes: service.duration_minutes,
    starts_at: start.toISOString(),
    ends_at: new Date(start.getTime() + service.duration_minutes * 60 * 1000).toISOString(),
    status,
    auto_assigned: auto,
  }
}

export function buildDemo(date = todayHkt()) {
  const bookings: Booking[] = []
  const plans: Array<[string, string, string, string, BookingStatus, boolean, string]> = [
    ['陳先生', '91230001', '14:00', SERVICE_60, 'confirmed', false, 'demo-1'],
    ['林先生', '91230002', '14:00', SERVICE_60, 'pending', true, 'demo-2'],
    ['黃先生', '91230003', '16:30', SERVICE_90, 'confirmed', false, 'demo-3'],
    ['張先生', '91230004', '18:00', SERVICE_60, 'completed', true, 'demo-4'],
  ]

  for (const [guest, phone, time, serviceId, status, auto, id] of plans) {
    const service = serviceById.get(serviceId)!
    const start = hktStamp(date, time)
    const end = new Date(start.getTime() + service.duration_minutes * 60 * 1000)
    const staff = chooseStaff(ROSTER, serviceId, start, end, bookings, [], null)
    if (!staff) continue
    bookings.push(booking(id, guest, phone, staff.id, serviceId, start, status, auto))
  }

  const timeOff: TimeOff[] = []
  const tomorrow = addDays(date, 1)
  const offStaff = ROSTER.find((member) => shiftFor(member.weekly_schedule, tomorrow))
  if (offStaff) {
    const shift = shiftFor(offStaff.weekly_schedule, tomorrow)!
    timeOff.push({
      id: 'demo-off',
      staff_id: offStaff.id,
      staff_name: offStaff.name,
      starts_at: hktStamp(tomorrow, shift.start).toISOString(),
      ends_at: hktStamp(tomorrow, shift.end).toISOString(),
      reason: '例假',
    })
  }

  const onLeaveToday = ROSTER.find((member) => {
    const shift = shiftFor(member.weekly_schedule, date)
    if (!shift) return false
    const startMin = Number(shift.start.slice(0, 2)) * 60
    return startMin <= 15 * 60 && !bookings.some((item) => item.staff_id === member.id)
  })
  if (onLeaveToday) {
    timeOff.push({
      id: 'demo-off-today',
      staff_id: onLeaveToday.id,
      staff_name: onLeaveToday.name,
      starts_at: hktStamp(date, '15:00').toISOString(),
      ends_at: hktStamp(date, '18:00').toISOString(),
      reason: '個人事假',
    })
  }

  return { bookings, timeOff, roster: ROSTER, services: SERVICES }
}

export function buildDemoWeek(date = todayHkt()) {
  const days = weekDates(date)
  const bookings = days.flatMap((day) =>
    buildDemo(day).bookings.map((item) => ({ ...item, id: `${day}-${item.id}` })),
  )
  const weekStart = dayRange(days[0]).start
  const weekEnd = dayRange(days[6]).end
  const timeOff = buildDemo(date).timeOff.filter((item) => item.starts_at < weekEnd && item.ends_at > weekStart)
  const staff = ROSTER.filter((member) => member.active)
    .map((member) => ({
      id: member.id,
      name: member.name,
      weekly_schedule: member.weekly_schedule,
      serviceIds: member.serviceIds,
    }))
    .sort((a, b) => a.name.localeCompare(b.name, 'en'))
  return { bookings, timeOff, staff }
}
