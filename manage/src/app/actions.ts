'use server'

import { revalidatePath } from 'next/cache'
import { redirect } from 'next/navigation'
import { humanError } from '@/lib/errors'
import { requireSession } from '@/lib/session'
import { readSlotMap, slotStarts, type SlotMap } from '@/lib/shifts'
import { isValidDate, mondayOf } from '@/lib/time'
import type { BookingStatus } from '@/lib/types'
import { noticeLabel, notifyConfirmed, type Notice } from '@/lib/whatsapp'

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i

type BookingJoin = {
  id: string
  guest_name: string
  guest_phone: string
  starts_at: string
  ends_at: string
  status: BookingStatus
  auto_assigned: boolean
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

export type BookingActionResult = { ok: true; message: string } | { ok: false; error: string }

function rethrowNavigation(error: unknown): void {
  if (
    typeof error === 'object' &&
    error !== null &&
    'digest' in error &&
    typeof (error as { digest: unknown }).digest === 'string' &&
    (error as { digest: string }).digest.startsWith('NEXT_')
  ) {
    throw error
  }
}

function fail(error: unknown): BookingActionResult {
  rethrowNavigation(error)
  const message = error instanceof Error ? error.message : '操作失敗，請再試一次。'
  console.error(error)
  return { ok: false, error: message }
}

async function loadNoticeBooking(id: string) {
  const { supabase, profile } = await requireSession()
  if (!profile || (profile.role !== 'admin' && profile.role !== 'receptionist')) {
    throw new Error('你沒有權限做這個操作。')
  }

  const { data, error } = await supabase
    .from('bookings')
    .select(
      'id, guest_name, guest_phone, starts_at, ends_at, status, auto_assigned, service:services(name, price, duration_minutes), staff:staff(name)',
    )
    .eq('id', id)
    .maybeSingle()

  if (error || !data) throw new Error(error ? humanError(error.message) : '找不到這張預約。')
  const row = data as BookingJoin
  const service = one(row.service)
  const staff = one(row.staff)
  if (!service || !staff) throw new Error('找不到這張預約。')

  return {
    supabase,
    row,
    payload: {
      guestName: row.guest_name,
      guestPhone: row.guest_phone,
      staffName: staff.name,
      serviceName: service.name,
      price: Number(service.price),
      duration: service.duration_minutes,
      startsAt: row.starts_at,
      endsAt: row.ends_at,
      autoAssigned: row.auto_assigned,
    },
  }
}

function describe(notice: Notice | null, prefix: string): string {
  return notice ? `${prefix}${noticeLabel(notice)}` : prefix
}

export async function createBooking(input: {
  guestName: string
  guestPhone: string
  serviceId: string
  startsAt: string
  staffId: string | null
  confirm: boolean
}): Promise<BookingActionResult> {
  try {
    const { supabase } = await requireSession()
    const guestName = input.guestName.trim()
    const guestPhone = input.guestPhone.trim()
    if (!guestName || guestName.length > 100 || guestPhone.length < 6) {
      return { ok: false, error: '請填寫客人姓名和電話。' }
    }
    if (!UUID.test(input.serviceId) || (input.staffId && !UUID.test(input.staffId))) {
      return { ok: false, error: '預約資料不正確。' }
    }
    const starts = new Date(input.startsAt)
    if (Number.isNaN(starts.getTime())) return { ok: false, error: '預約時間不正確。' }

    const { data, error } = await supabase.rpc('create_booking', {
      p_guest_name: guestName,
      p_guest_phone: guestPhone,
      p_service_id: input.serviceId,
      p_starts_at: starts.toISOString(),
      p_staff_id: input.staffId,
    })

    if (error) return { ok: false, error: humanError(error.message) }
    const raw = Array.isArray(data) ? data[0] : data
    const created = (typeof raw === 'string' ? JSON.parse(raw) : raw) as { id?: string } | null
    const id = created?.id
    if (!id) return { ok: false, error: '預約未能建立。' }

    if (input.confirm) {
      const { data: updated, error: updateError } = await supabase
        .from('bookings')
        .update({ status: 'confirmed' })
        .eq('id', id)
        .select('id')
      if (updateError || !updated?.length) {
        revalidatePath('/')
        return {
          ok: false,
          error: `預約已建立為待確認，但確認失敗：${humanError(updateError?.message ?? 'not allowed')}`,
        }
      }
    }

    const loaded = await loadNoticeBooking(id)
    const notice = input.confirm ? await notifyConfirmed(loaded.payload) : null
    revalidatePath('/')
    const assigned = input.confirm ? '已確認。' : '已建立為待確認。'
    return {
      ok: true,
      message: describe(notice, `${assigned}師傅：${loaded.payload.staffName}${loaded.payload.autoAssigned ? '（系統分配）' : ''}。`),
    }
  } catch (error) {
    return fail(error)
  }
}

export async function setBookingStatus(id: string, status: BookingStatus): Promise<BookingActionResult> {
  try {
    if (!UUID.test(id)) return { ok: false, error: '找不到這張預約。' }
    const loaded = await loadNoticeBooking(id)
    if (loaded.row.status === status) return { ok: true, message: '狀態沒有改變。' }

    const { data, error } = await loaded.supabase.from('bookings').update({ status }).eq('id', id).select('id')
    if (error || !data?.length) return { ok: false, error: humanError(error?.message ?? 'not allowed') }

    const notice =
      status === 'confirmed' && loaded.row.status !== 'confirmed' ? await notifyConfirmed(loaded.payload) : null

    revalidatePath('/')
    const prefix =
      status === 'confirmed'
        ? '已確認。'
        : status === 'completed'
          ? '已標記完成。'
          : status === 'cancelled'
            ? '已取消。'
            : '已更新。'
    return { ok: true, message: describe(notice, prefix) }
  } catch (error) {
    return fail(error)
  }
}

export async function moveBooking(id: string, staffId: string, startsAt: string): Promise<BookingActionResult> {
  try {
    if (!UUID.test(id) || !UUID.test(staffId)) return { ok: false, error: '預約資料不正確。' }
    const starts = new Date(startsAt)
    if (Number.isNaN(starts.getTime())) return { ok: false, error: '預約時間不正確。' }
    const { supabase, profile } = await requireSession()
    if (!profile || (profile.role !== 'admin' && profile.role !== 'receptionist')) {
      return { ok: false, error: '你沒有權限做這個操作。' }
    }

    const { error } = await supabase.rpc('move_booking', {
      p_booking_id: id,
      p_staff_id: staffId,
      p_starts_at: starts.toISOString(),
    })
    if (error) return { ok: false, error: humanError(error.message) }
    revalidatePath('/')
    return { ok: true, message: '已更新預約。' }
  } catch (error) {
    return fail(error)
  }
}

export async function updateBooking(input: {
  id: string
  guestName: string
  guestPhone: string
  serviceId: string
  staffId: string
  startsAt: string
  notes: string
}): Promise<BookingActionResult> {
  try {
    const guestName = input.guestName.trim()
    const guestPhone = input.guestPhone.trim()
    if (!UUID.test(input.id) || !UUID.test(input.serviceId) || !UUID.test(input.staffId)) {
      return { ok: false, error: '預約資料不正確。' }
    }
    if (!guestName || guestName.length > 100 || guestPhone.length < 6 || guestPhone.length > 30) {
      return { ok: false, error: '請填寫客人姓名和電話。' }
    }
    const starts = new Date(input.startsAt)
    if (Number.isNaN(starts.getTime())) return { ok: false, error: '預約時間不正確。' }
    const { supabase, profile } = await requireSession()
    if (!profile || (profile.role !== 'admin' && profile.role !== 'receptionist')) {
      return { ok: false, error: '你沒有權限做這個操作。' }
    }
    const { error } = await supabase.rpc('update_booking', {
      p_booking_id: input.id,
      p_guest_name: guestName,
      p_guest_phone: guestPhone,
      p_service_id: input.serviceId,
      p_staff_id: input.staffId,
      p_starts_at: starts.toISOString(),
      p_notes: input.notes.trim().slice(0, 500),
    })
    if (error) return { ok: false, error: humanError(error.message) }
    revalidatePath('/')
    return { ok: true, message: '已更新預約。' }
  } catch (error) {
    return fail(error)
  }
}

export async function resendWhatsApp(id: string): Promise<BookingActionResult> {
  try {
    if (!UUID.test(id)) return { ok: false, error: '找不到這張預約。' }
    const loaded = await loadNoticeBooking(id)
    if (loaded.row.status !== 'confirmed') return { ok: false, error: '只有已確認的預約可以補發 WhatsApp。' }
    const notice = await notifyConfirmed(loaded.payload)
    return { ok: true, message: noticeLabel(notice) }
  } catch (error) {
    return fail(error)
  }
}

export async function createTimeOff(input: {
  staffId: string
  startsAt: string
  endsAt: string
  reason: string
}): Promise<BookingActionResult> {
  try {
    const { supabase, profile } = await requireSession()
    if (!profile || (profile.role !== 'admin' && profile.role !== 'receptionist')) {
      return { ok: false, error: '你沒有權限做這個操作。' }
    }
    if (!UUID.test(input.staffId)) return { ok: false, error: '請選擇師傅。' }
    const starts = new Date(input.startsAt)
    const ends = new Date(input.endsAt)
    if (Number.isNaN(starts.getTime()) || Number.isNaN(ends.getTime()) || ends <= starts) {
      return { ok: false, error: '放假的結束時間必須晚於開始時間。' }
    }

    const { error } = await supabase.from('time_off').insert({
      staff_id: input.staffId,
      starts_at: starts.toISOString(),
      ends_at: ends.toISOString(),
      reason: input.reason.trim().slice(0, 200),
    })
    if (error) return { ok: false, error: humanError(error.message) }
    revalidatePath('/')
    revalidatePath('/time-off')
    return { ok: true, message: '已記下放假。' }
  } catch (error) {
    return fail(error)
  }
}

export async function deleteTimeOff(id: string): Promise<BookingActionResult> {
  try {
    const { supabase, profile } = await requireSession()
    if (!profile || (profile.role !== 'admin' && profile.role !== 'receptionist')) {
      return { ok: false, error: '你沒有權限做這個操作。' }
    }
    const { error } = await supabase.from('time_off').delete().eq('id', id)
    if (error) return { ok: false, error: humanError(error.message) }
    revalidatePath('/')
    revalidatePath('/time-off')
    return { ok: true, message: '已刪除放假紀錄。' }
  } catch (error) {
    return fail(error)
  }
}

export async function saveRosterWeek(weekStart: string, slots: SlotMap): Promise<BookingActionResult> {
  try {
    if (!isValidDate(weekStart) || mondayOf(weekStart) !== weekStart) {
      return { ok: false, error: '更表必須由星期一開始。' }
    }
    const allowed = new Set(slotStarts())
    const clean = readSlotMap(slots, weekStart)
    for (const times of Object.values(clean)) {
      if (times.some((time) => !allowed.has(time))) return { ok: false, error: '更表格式不正確。' }
    }
    const { supabase, profile } = await requireSession()
    if (!profile || profile.role !== 'therapist' || !profile.staff_id) {
      return { ok: false, error: '你沒有權限做這個操作。' }
    }
    const { error } = await supabase.rpc('save_roster_week', {
      p_week_start: weekStart,
      p_slots: clean,
    })
    if (error) return { ok: false, error: humanError(error.message) }
    revalidatePath('/')
    revalidatePath('/roster')
    return { ok: true, message: '更表已提交，等管理員批准。批准後日曆先會變灰。' }
  } catch (error) {
    return fail(error)
  }
}

export async function reviewRosterWeek(
  staffId: string,
  weekStart: string,
  decision: 'approve' | 'changes',
  note: string,
): Promise<BookingActionResult> {
  try {
    if (!UUID.test(staffId) || !isValidDate(weekStart) || mondayOf(weekStart) !== weekStart) {
      return { ok: false, error: '找不到這份更表。' }
    }
    if (decision !== 'approve' && decision !== 'changes') return { ok: false, error: '無法處理這個審批。' }
    const { supabase, profile } = await requireSession()
    if (!profile || profile.role !== 'admin') return { ok: false, error: '你沒有權限做這個操作。' }
    const { error } = await supabase.rpc('review_roster_week', {
      p_staff: staffId,
      p_week_start: weekStart,
      p_decision: decision,
      p_note: note.trim().slice(0, 200),
    })
    if (error) return { ok: false, error: humanError(error.message) }
    revalidatePath('/')
    revalidatePath('/roster')
    return { ok: true, message: decision === 'approve' ? '已批准。日曆會按這份更表顯示。' : '已要求師傅修改。' }
  } catch (error) {
    return fail(error)
  }
}

export async function signOut() {
  const { supabase } = await requireSession()
  await supabase.auth.signOut()
  redirect('/login')
}
