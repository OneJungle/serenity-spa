import { chooseStaff } from '../src/lib/availability.ts'
import { assignLanes } from '../src/lib/calendar.ts'
import { defaultCommission } from '../src/lib/commission.ts'
import { findMoveConflict, guestClashMessage } from '../src/lib/move.ts'
import { buildReport } from '../src/lib/report.ts'
import { ROSTER, SERVICES } from '../src/lib/roster.ts'
import { calendarSlots } from '../src/lib/shifts.ts'
import { formatReportRange, hkd, hktStamp, rosterSubmittedLabel } from '../src/lib/time.ts'
import { SERVICE_60, SERVICE_90, type Booking, type StaffMember } from '../src/lib/types.ts'

function assert(condition: unknown, message: string): asserts condition {
  if (!condition) throw new Error(message)
}

function booking(staff: StaffMember, start: Date, minutes: number, serviceId: string): Booking {
  return {
    id: `${staff.id}-${start.toISOString()}`,
    guest_name: '客人',
    guest_phone: '91230000',
    service_id: serviceId,
    staff_id: staff.id,
    staff_name: staff.name,
    service_name: '服務',
    price: 498,
    duration_minutes: minutes,
    starts_at: start.toISOString(),
    ends_at: new Date(start.getTime() + minutes * 60 * 1000).toISOString(),
    status: 'confirmed',
    auto_assigned: false,
  }
}

const lanes = assignLanes([
  { id: 'a', start: 0, end: 60 },
  { id: 'b', start: 0, end: 60 },
  { id: 'c', start: 60, end: 120 },
])
const laneA = lanes.find((item) => item.id === 'a')
const laneB = lanes.find((item) => item.id === 'b')
const laneC = lanes.find((item) => item.id === 'c')
assert(laneA && laneB && laneA.lane !== laneB.lane && laneA.lanes === 2, 'overlapping bookings sit side by side')
assert(laneC && laneC.lanes === 1, 'a later booking does not keep the earlier width')

const monday = hktStamp('2026-10-19', '14:00')
const mondayEnd = new Date(monday.getTime() + 60 * 60 * 1000)
const kai = ROSTER.find((member) => member.name.startsWith('Kai'))
const felix = ROSTER.find((member) => member.name.startsWith('Felix'))
const ethan = ROSTER.find((member) => member.name.startsWith('Ethan'))
assert(kai && felix && ethan, 'roster')

const busy = booking(kai, monday, 60, SERVICE_60)
assert(chooseStaff([kai, felix], SERVICE_60, monday, mondayEnd, [busy], [], null)?.id === felix.id, 'auto skips a busy therapist')
assert(chooseStaff([kai], SERVICE_60, monday, mondayEnd, [busy], [], kai.id) === null, 'a named therapist cannot be double booked')
assert(chooseStaff([ethan], SERVICE_60, monday, mondayEnd, [], [], ethan.id) === null, 'skill is required')
assert(
  chooseStaff([ethan], SERVICE_90, monday, new Date(monday.getTime() + 90 * 60 * 1000), [], [], null)?.id === ethan.id,
  '90-minute skill is accepted',
)

const sunday = hktStamp('2026-10-18', '12:00')
assert(
  chooseStaff([kai], SERVICE_60, sunday, new Date(sunday.getTime() + 60 * 60 * 1000), [], [], kai.id) === null,
  'weekly schedule is enforced',
)

const early = hktStamp('2026-10-19', '11:00')
assert(
  chooseStaff([kai], SERVICE_60, early, new Date(early.getTime() + 60 * 60 * 1000), [], [], kai.id) === null,
  'shop hours are 12:00-22:00',
)

assert(
  chooseStaff([kai], SERVICE_60, monday, mondayEnd, [], [
    {
      id: 'leave',
      staff_id: kai.id,
      staff_name: kai.name,
      starts_at: monday.toISOString(),
      ends_at: mondayEnd.toISOString(),
      reason: '假',
    },
  ], kai.id) === null,
  'time off blocks the slot',
)

const morning = hktStamp('2026-10-19', '12:00')
const preferred = chooseStaff(
  [kai, felix],
  SERVICE_60,
  monday,
  mondayEnd,
  [booking(felix, morning, 60, SERVICE_60)],
  [],
  null,
)
assert(preferred?.id === kai.id, 'auto assignment prefers the therapist with fewer bookings that day')

const adjacent = new Date(mondayEnd.getTime())
const after = new Date(adjacent.getTime() + 60 * 60 * 1000)
assert(
  chooseStaff([kai], SERVICE_60, adjacent, after, [busy], [], kai.id)?.id === kai.id,
  'a booking can start when the previous one ends',
)

const kaiStaff = ROSTER.find((member) => member.name.startsWith('Kai'))!
const adrian = ROSTER.find((member) => member.name.startsWith('Adrian'))!
const placed = booking(kaiStaff, hktStamp('2026-10-26', '14:00'), 60, SERVICE_60)
const other = booking(kaiStaff, hktStamp('2026-10-26', '16:00'), 60, SERVICE_60)
const staff = ROSTER.map((member) => ({
  id: member.id,
  name: member.name,
  weekly_schedule: member.weekly_schedule,
  serviceIds: member.serviceIds,
}))
assert(
  findMoveConflict(placed, kaiStaff.id, hktStamp('2026-10-26', '18:00').toISOString(), hktStamp('2026-10-26', '19:00').toISOString(), [placed, other], [], staff) === null,
  'a free slot on the same therapist is allowed',
)
assert(guestClashMessage('阿May') === '阿May 呢個時段已經有客', 'guest clash names the therapist')
const finished = { ...placed, status: 'completed' as const }
assert(
  findMoveConflict(finished, kaiStaff.id, other.starts_at, other.ends_at, [finished], [], staff) === '已完成的預約不能移動。',
  'a completed booking cannot move',
)
assert(
  findMoveConflict(finished, finished.staff_id, finished.starts_at, finished.ends_at, [finished], [], staff) === null,
  'a completed booking can stay where it is',
)
assert(
  findMoveConflict(placed, kaiStaff.id, other.starts_at, other.ends_at, [placed, other], [], staff) === guestClashMessage(kaiStaff.name),
  'overlapping another booking is a conflict',
)
assert(
  findMoveConflict(placed, kaiStaff.id, hktStamp('2026-10-26', '09:00').toISOString(), hktStamp('2026-10-26', '10:00').toISOString(), [placed], [], staff)?.includes('12:00') === true,
  'morning drops stay outside shop hours',
)
const deep = booking(kaiStaff, hktStamp('2026-10-26', '14:00'), 90, SERVICE_90)
assert(
  findMoveConflict(deep, adrian.id, deep.starts_at, deep.ends_at, [deep], [], staff)?.includes('不做') === true,
  'a therapist who cannot perform the service is rejected',
)

const publishedKai = {
  ...staff.find((member) => member.id === kaiStaff.id)!,
  published: { '2026-10-26': ['18:00', '18:30', '20:00'] },
}
const publishedStaff = staff.map((member) => (member.id === publishedKai.id ? publishedKai : member))
assert(
  findMoveConflict(placed, kaiStaff.id, hktStamp('2026-10-26', '18:00').toISOString(), hktStamp('2026-10-26', '19:00').toISOString(), [placed], [], publishedStaff) === null,
  'a published pair of slots can take a one-hour booking',
)
assert(
  findMoveConflict(placed, kaiStaff.id, hktStamp('2026-10-26', '19:00').toISOString(), hktStamp('2026-10-26', '20:00').toISOString(), [placed], [], publishedStaff)?.includes('更表') === true,
  'a gap in the published roster blocks the drop',
)
assert(
  findMoveConflict(placed, kaiStaff.id, hktStamp('2026-10-26', '20:00').toISOString(), hktStamp('2026-10-26', '21:00').toISOString(), [placed], [], publishedStaff)?.includes('更表') === true,
  'one half-hour slot cannot cover a one-hour booking',
)

assert(calendarSlots('pending', { '2026-10-26': ['12:00'] }, null) === null, 'a pending roster stays off the calendar')
assert(
  calendarSlots('confirmed', { '2026-10-26': ['12:00'] }, null)?.['2026-10-26']?.[0] === '12:00',
  'a confirmed roster is what the calendar uses',
)
assert(
  calendarSlots('changes_requested', { '2026-10-26': ['18:00'] }, { '2026-10-26': ['12:00'] })?.['2026-10-26']?.[0] === '12:00',
  'a change request keeps the last approved roster',
)
assert(rosterSubmittedLabel('Kai 師傅', '2026-10-26', '2026-10-19') === 'Kai 師傅 已提交下週更表', 'next week notice names the therapist')

assert(hkd(12345) === 'HK$12,345', 'money shows HK$ and thousands separators')
assert(formatReportRange('2026-10-01', '2026-10-31') === '1–31/10/2026', 'a full month formats as day range')
assert(defaultCommission(SERVICE_60) === 200 && defaultCommission(SERVICE_90) === 240, 'demo services have a commission')
assert(
  SERVICES.every((service) => service.commission === defaultCommission(service.id)),
  'roster commission matches the payroll rates',
)

const shop = buildReport(
  [
    { staffId: 'kai', staffName: 'Kai 師傅', serviceId: SERVICE_60, serviceName: '60分鐘經典按摩', price: 498, commission: 200 },
    { staffId: 'kai', staffName: 'Kai 師傅', serviceId: SERVICE_90, serviceName: '90分鐘深層舒壓按摩', price: 598, commission: 240 },
    { staffId: 'leo', staffName: 'Leo 師傅', serviceId: SERVICE_60, serviceName: '60分鐘經典按摩', price: 498, commission: 200 },
  ],
  [
    { id: 'kai', name: 'Kai 師傅' },
    { id: 'leo', name: 'Leo 師傅' },
    { id: 'ren', name: 'Ren 師傅' },
  ],
  [
    { id: SERVICE_60, name: '60分鐘經典按摩' },
    { id: SERVICE_90, name: '90分鐘深層舒壓按摩' },
  ],
)
assert(shop.revenue === 1594, 'revenue adds the price of completed bookings')
assert(shop.payroll.find((row) => row.staffId === 'kai')?.jobs === 2, 'a therapist job count includes every service')
assert(shop.payroll.find((row) => row.staffId === 'kai')?.byService[SERVICE_60] === 1, 'service counts are split per therapist')
assert(shop.payroll.find((row) => row.staffId === 'kai')?.commission === 440, 'pay is the sum of booking commission')
assert(shop.payroll.find((row) => row.staffId === 'ren')?.jobs === 0, 'a therapist with no jobs stays on the payroll')
assert(shop.services.find((service) => service.serviceId === SERVICE_60)?.top === true, 'the busiest service is marked')
assert(shop.services.find((service) => service.serviceId === SERVICE_90)?.revenue === 598, 'service revenue is the price total')

console.log('booking rules ok')
