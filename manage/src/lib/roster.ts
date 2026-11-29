import { SERVICE_60, SERVICE_90, type Service, type StaffMember } from './types'

const FULL = { start: '12:00', end: '22:00' }
const DAY = { start: '12:00', end: '18:00' }
const LATE = { start: '14:00', end: '22:00' }
const EARLY = { start: '12:00', end: '20:00' }
const MID = { start: '13:00', end: '22:00' }
const EVE = { start: '16:00', end: '22:00' }

export const SERVICES: Service[] = [
  { id: SERVICE_60, name: '60分鐘經典按摩', price: 498, duration_minutes: 60, commission: 200 },
  { id: SERVICE_90, name: '90分鐘深層舒壓按摩', price: 598, duration_minutes: 90, commission: 240 },
]

function member(
  n: number,
  name: string,
  serviceIds: string[],
  weekly_schedule: StaffMember['weekly_schedule'],
): StaffMember {
  return {
    id: `a0000000-0000-4000-8000-00000000000${n}`,
    name,
    active: true,
    serviceIds,
    weekly_schedule,
  }
}

/** Mirrors supabase/seed.sql for the offline preview. */
export const ROSTER: StaffMember[] = [
  member(1, 'Kai 師傅', [SERVICE_60, SERVICE_90], {
    mon: FULL,
    tue: FULL,
    wed: FULL,
    thu: FULL,
    fri: FULL,
    sat: DAY,
  }),
  member(2, 'Leo 師傅', [SERVICE_60, SERVICE_90], {
    tue: FULL,
    wed: FULL,
    thu: FULL,
    fri: FULL,
    sat: FULL,
  }),
  member(3, 'Ren 師傅', [SERVICE_60], {
    wed: LATE,
    thu: LATE,
    fri: LATE,
    sat: LATE,
    sun: LATE,
  }),
  member(4, 'Marcus 師傅', [SERVICE_60, SERVICE_90], {
    mon: EARLY,
    tue: EARLY,
    wed: EARLY,
    thu: EARLY,
    fri: FULL,
  }),
  member(5, 'Ethan 師傅', [SERVICE_90], {
    mon: FULL,
    wed: FULL,
    fri: FULL,
    sat: FULL,
    sun: FULL,
  }),
  member(6, 'Noah 師傅', [SERVICE_60, SERVICE_90], {
    thu: MID,
    fri: MID,
    sat: MID,
    sun: MID,
    mon: MID,
  }),
  member(7, 'Adrian 師傅', [SERVICE_60], {
    sun: DAY,
    mon: DAY,
    tue: DAY,
    wed: DAY,
    thu: DAY,
    fri: DAY,
    sat: DAY,
  }),
  member(8, 'Owen 師傅', [SERVICE_60, SERVICE_90], {
    tue: EVE,
    wed: EVE,
    thu: EVE,
    fri: EVE,
    sat: EVE,
    sun: EVE,
  }),
  member(9, 'Felix 師傅', [SERVICE_60, SERVICE_90], {
    mon: FULL,
    tue: FULL,
    wed: FULL,
    thu: FULL,
    fri: FULL,
    sat: FULL,
  }),
]
