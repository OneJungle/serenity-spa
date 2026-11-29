export type Role = 'admin' | 'therapist' | 'receptionist'
export type BookingStatus = 'pending' | 'confirmed' | 'completed' | 'cancelled'
export type RosterStatus = 'pending' | 'confirmed' | 'changes_requested'
export type DayKey = 'sun' | 'mon' | 'tue' | 'wed' | 'thu' | 'fri' | 'sat'
export type Shift = { start: string; end: string }
export type WeeklySchedule = Partial<Record<DayKey, Shift>>

export type Service = {
  id: string
  name: string
  price: number
  duration_minutes: number
  commission?: number
}

export type StaffMember = {
  id: string
  name: string
  active: boolean
  weekly_schedule: WeeklySchedule
  serviceIds: string[]
  published?: Record<string, string[]> | null
}

export type Booking = {
  id: string
  guest_name: string
  guest_phone: string
  service_id: string
  staff_id: string
  staff_name: string
  service_name: string
  price: number
  duration_minutes: number
  starts_at: string
  ends_at: string
  status: BookingStatus
  auto_assigned: boolean
  notes?: string
}

export type TimeOff = {
  id: string
  staff_id: string
  staff_name: string
  starts_at: string
  ends_at: string
  reason: string
}

export type Profile = {
  role: Role
  staff_id: string | null
  display_name: string
}

export const SERVICE_60 = 'b0000000-0000-4000-8000-000000000060'
export const SERVICE_90 = 'b0000000-0000-4000-8000-000000000090'
