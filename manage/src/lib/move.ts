import { ROW_PX, SLOT_MIN, VIEW_END, VIEW_START } from './calendar'
import { onShift, type SlotMap } from './shifts'
import { CLOSE_MIN, OPEN_MIN, hktDate, hktMinutes } from './time'
import type { Booking, TimeOff, WeeklySchedule } from './types'

export type CalendarStaff = {
  id: string
  name: string
  weekly_schedule?: WeeklySchedule
  serviceIds?: string[]
  published?: SlotMap | null
}

export function snapToSlot(gridTop: number, blockTop: number): number {
  const slots = Math.round((blockTop - gridTop) / ROW_PX)
  const minutes = VIEW_START + slots * SLOT_MIN
  if (minutes < VIEW_START) return VIEW_START
  if (minutes > VIEW_END - SLOT_MIN) return VIEW_END - SLOT_MIN
  return minutes
}

function overlaps(aStart: string, aEnd: string, bStart: string, bEnd: string): boolean {
  return new Date(aStart).getTime() < new Date(bEnd).getTime() && new Date(bStart).getTime() < new Date(aEnd).getTime()
}

export function guestClashMessage(staffName: string): string {
  const name = staffName.trim() || '這位師傅'
  return `${name} 呢個時段已經有客`
}

export function findMoveConflict(
  booking: Booking,
  staffId: string,
  startsAt: string,
  endsAt: string,
  bookings: Booking[],
  timeOff: TimeOff[],
  staff: CalendarStaff[],
  options?: { allowPast?: boolean },
): string | null {
  const start = new Date(startsAt).getTime()
  const end = new Date(endsAt).getTime()
  if (Number.isNaN(start) || Number.isNaN(end) || end <= start) return '預約時間不正確。'
  const samePlace =
    staffId === booking.staff_id &&
    start === new Date(booking.starts_at).getTime() &&
    end === new Date(booking.ends_at).getTime()
  if (booking.status === 'completed' && !samePlace) return '已完成的預約不能移動。'
  if (!options?.allowPast && start < Date.now() - 60_000) return '不能預約已經過去的時間。'

  const day = hktDate(startsAt)
  const startMin = hktMinutes(startsAt)
  const endMin = hktDate(endsAt) === day ? hktMinutes(endsAt) : 24 * 60
  if (hktDate(endsAt) !== day || startMin < OPEN_MIN || endMin > CLOSE_MIN) {
    return '預約必須落在 12:00–22:00。'
  }

  const member = staff.find((item) => item.id === staffId)
  if (!member) return '找不到這位師傅。'
  if (member.serviceIds && !member.serviceIds.includes(booking.service_id)) {
    return '這位師傅不做這項服務。'
  }
  if (member.published || member.weekly_schedule) {
    if (!onShift(member, day, startMin, endMin)) return '這位師傅當時沒有空，或不在更表內。'
  }

  const clash = bookings.some(
    (other) =>
      other.id !== booking.id &&
      other.staff_id === staffId &&
      other.status !== 'cancelled' &&
      overlaps(startsAt, endsAt, other.starts_at, other.ends_at),
  )
  if (clash) return guestClashMessage(member.name)

  const leave = timeOff.some((item) => item.staff_id === staffId && overlaps(startsAt, endsAt, item.starts_at, item.ends_at))
  if (leave) return '時間衝突：這位師傅該時段正在放假。'
  return null
}
