import { onShift } from './shifts'
import { CLOSE_MIN, OPEN_MIN, hktDate, hktMinutes, weekdayKey } from './time'
import type { Booking, StaffMember, TimeOff } from './types'

export function rangesOverlap(a0: number, a1: number, b0: number, b1: number): boolean {
  return a0 < b1 && b0 < a1
}

function shiftCovers(staff: StaffMember, start: Date, end: Date): boolean {
  if (hktDate(start) !== hktDate(end)) return false
  const startMin = hktMinutes(start)
  const endMin = hktMinutes(end)
  if (startMin < OPEN_MIN || endMin > CLOSE_MIN) return false
  if (staff.published) return onShift(staff, hktDate(start), startMin, endMin)
  const shift = staff.weekly_schedule[weekdayKey(hktDate(start))]
  if (!shift) return false
  const [sh, sm] = shift.start.split(':').map(Number)
  const [eh, em] = shift.end.split(':').map(Number)
  return startMin >= sh * 60 + sm && endMin <= eh * 60 + em
}

export function isFree(
  staff: StaffMember,
  serviceId: string,
  start: Date,
  end: Date,
  bookings: Booking[],
  timeOff: TimeOff[],
): boolean {
  if (!staff.active || !staff.serviceIds.includes(serviceId)) return false
  if (!shiftCovers(staff, start, end)) return false
  const a0 = start.getTime()
  const a1 = end.getTime()
  const blockedByLeave = timeOff.some(
    (item) =>
      item.staff_id === staff.id &&
      rangesOverlap(a0, a1, new Date(item.starts_at).getTime(), new Date(item.ends_at).getTime()),
  )
  if (blockedByLeave) return false
  return !bookings.some(
    (booking) =>
      booking.staff_id === staff.id &&
      booking.status !== 'cancelled' &&
      rangesOverlap(a0, a1, new Date(booking.starts_at).getTime(), new Date(booking.ends_at).getTime()),
  )
}

export function chooseStaff(
  roster: StaffMember[],
  serviceId: string,
  start: Date,
  end: Date,
  bookings: Booking[],
  timeOff: TimeOff[],
  staffId: string | null,
): StaffMember | null {
  if (staffId) {
    const chosen = roster.find((member) => member.id === staffId) ?? null
    if (!chosen || !isFree(chosen, serviceId, start, end, bookings, timeOff)) return null
    return chosen
  }

  const day = hktDate(start)
  const candidates = roster
    .filter((member) => isFree(member, serviceId, start, end, bookings, timeOff))
    .sort((a, b) => {
      const load = (id: string) =>
        bookings.filter(
          (booking) =>
            booking.staff_id === id && booking.status !== 'cancelled' && hktDate(booking.starts_at) === day,
        ).length
      const diff = load(a.id) - load(b.id)
      if (diff !== 0) return diff
      return a.name.localeCompare(b.name, 'zh-HK')
    })

  return candidates[0] ?? null
}
