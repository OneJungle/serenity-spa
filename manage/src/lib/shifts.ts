import { VIEW_END, VIEW_START } from './calendar'
import { CLOSE_MIN, OPEN_MIN, formatClock, mondayOf, shiftFor, weekDates } from './time'
import type { WeeklySchedule } from './types'

/** Half-hour starts that can be booked, keyed by civil date. */
export type SlotMap = Record<string, string[]>

/** Pending and change requests stay off the calendar until an admin approves them. */
export function calendarSlots(status: string | null | undefined, slots: SlotMap | null, approved: SlotMap | null): SlotMap | null {
  if (status === 'pending' || status === 'changes_requested') return approved
  return slots
}

export type ShiftSource = {
  weekly_schedule?: WeeklySchedule
  published?: SlotMap | null
}

const TIME_RE = /^(1[2-9]|2[0-1]):(00|30)$/

export function slotStarts(): string[] {
  const times: string[] = []
  for (let minutes = OPEN_MIN; minutes < CLOSE_MIN; minutes += 30) times.push(formatClock(minutes))
  return times
}

export function templateSlots(schedule: WeeklySchedule | undefined, date: string): string[] {
  const shift = schedule ? shiftFor(schedule, date) : null
  if (!shift?.start || !shift.end) return []
  const [sh, sm] = shift.start.split(':').map(Number)
  const [eh, em] = shift.end.split(':').map(Number)
  const start = Math.max(sh * 60 + sm, OPEN_MIN)
  const end = Math.min(eh * 60 + em, CLOSE_MIN)
  const times: string[] = []
  for (let minutes = start; minutes + 30 <= end; minutes += 30) {
    if (minutes % 30 === 0) times.push(formatClock(minutes))
  }
  return times
}

export function templateWeek(schedule: WeeklySchedule | undefined, weekStart: string): SlotMap {
  const map: SlotMap = {}
  for (const date of weekDates(weekStart)) map[date] = templateSlots(schedule, date)
  return map
}

export function readSlotMap(value: unknown, weekStart: string): SlotMap {
  const source = value && typeof value === 'object' ? (value as Record<string, unknown>) : {}
  const map: SlotMap = {}
  for (const date of weekDates(weekStart)) {
    const list = source[date]
    const times = Array.isArray(list) ? list.filter((item): item is string => typeof item === 'string' && TIME_RE.test(item)) : []
    map[date] = [...new Set(times)].sort()
  }
  return map
}

export function shiftWeek(source: SlotMap, fromMonday: string, toMonday: string): SlotMap {
  const fromDays = weekDates(fromMonday)
  const toDays = weekDates(toMonday)
  const map: SlotMap = {}
  fromDays.forEach((date, index) => {
    map[toDays[index]] = [...(source[date] ?? [])]
  })
  return map
}

export function coversRange(slots: string[], startMin: number, endMin: number): boolean {
  if (endMin <= startMin || startMin % 30 !== 0 || endMin % 30 !== 0) return false
  const on = new Set(slots)
  for (let minutes = startMin; minutes < endMin; minutes += 30) {
    if (!on.has(formatClock(minutes))) return false
  }
  return true
}

export function effectiveSlots(source: ShiftSource, date: string): string[] {
  if (source.published) return source.published[date] ?? []
  return templateSlots(source.weekly_schedule, date)
}

export function onShift(source: ShiftSource, date: string, startMin: number, endMin: number): boolean {
  return coversRange(effectiveSlots(source, date), startMin, endMin)
}

export function offSpans(onTimes: string[]): { start: number; end: number }[] {
  const on = new Set(onTimes)
  const spans: { start: number; end: number }[] = []
  let cursor: number | null = null
  for (let minutes = VIEW_START; minutes < VIEW_END; minutes += 30) {
    const working = on.has(formatClock(minutes))
    if (!working && cursor == null) cursor = minutes
    if (working && cursor != null) {
      spans.push({ start: cursor, end: minutes })
      cursor = null
    }
  }
  if (cursor != null) spans.push({ start: cursor, end: VIEW_END })
  return spans
}

export function columnOnTimes(sources: ShiftSource[], date: string): string[] {
  const on = new Set<string>()
  for (const source of sources) {
    for (const time of effectiveSlots(source, date)) on.add(time)
  }
  return [...on]
}

export function sameSlots(a: SlotMap, b: SlotMap): boolean {
  const dates = new Set([...Object.keys(a), ...Object.keys(b)])
  for (const date of dates) {
    const left = [...(a[date] ?? [])].sort().join(',')
    const right = [...(b[date] ?? [])].sort().join(',')
    if (left !== right) return false
  }
  return true
}

export function weekStartOf(date: string): string {
  return mondayOf(date)
}
