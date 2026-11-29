import { redirect } from 'next/navigation'
import { RosterEditor } from '@/components/roster-editor'
import { Shell } from '@/components/shell'
import { humanError } from '@/lib/errors'
import { supabaseEnv } from '@/lib/env'
import { ROSTER } from '@/lib/roster'
import { requireSession } from '@/lib/session'
import { readSlotMap, type SlotMap } from '@/lib/shifts'
import { addDays, isValidDate, mondayOf, todayHkt } from '@/lib/time'
import type { RosterStatus, WeeklySchedule } from '@/lib/types'

export const dynamic = 'force-dynamic'

function rowMap(value: unknown, weekStart: string): SlotMap | null {
  if (!value || typeof value !== 'object') return null
  return readSlotMap(value, weekStart)
}

function asStatus(value: unknown): RosterStatus | null {
  if (value === 'pending' || value === 'confirmed' || value === 'changes_requested') return value
  return null
}

export default async function RosterPage({ searchParams }: { searchParams: { date?: string } }) {
  const focus = isValidDate(searchParams.date) ? searchParams.date : todayHkt()
  const weekStart = mondayOf(focus)
  const previousStart = addDays(weekStart, -7)

  if (!supabaseEnv()) {
    const kai = ROSTER[0]
    return (
      <Shell email="preview@one-j.example" profile={{ role: 'therapist', staff_id: kai.id, display_name: kai.name }} preview>
        <RosterEditor live={false} weekStart={weekStart} schedule={kai.weekly_schedule} saved={null} previous={null} />
      </Shell>
    )
  }

  const { user, profile, supabase } = await requireSession()
  if (!profile) redirect('/')
  if (profile.role !== 'therapist' || !profile.staff_id) redirect('/?view=month')

  const [{ data: staff, error: staffError }, rosterResult] = await Promise.all([
    supabase.from('staff').select('id, name, weekly_schedule').eq('id', profile.staff_id).maybeSingle(),
    supabase
      .from('roster_weeks')
      .select('week_start, slots, status, review_note, approved_slots')
      .eq('staff_id', profile.staff_id)
      .in('week_start', [weekStart, previousStart]),
  ])

  let rows = rosterResult.data
  let rosterError = rosterResult.error
  let approval = true
  if (rosterError && rosterError.message.toLowerCase().includes('roster_weeks')) {
    approval = false
    const fallback = await supabase
      .from('roster_weeks')
      .select('week_start, slots')
      .eq('staff_id', profile.staff_id)
      .in('week_start', [weekStart, previousStart])
    rows = (fallback.data ?? null) as typeof rosterResult.data
    rosterError = fallback.error && fallback.error.message.toLowerCase().includes('roster_weeks') ? null : fallback.error
  }

  if (staffError || rosterError || !staff) {
    return (
      <Shell email={user.email ?? ''} profile={profile}>
        <p className="panel px-6 py-8 text-sm">{humanError(staffError?.message || rosterError?.message || '找不到師傅資料。')}</p>
      </Shell>
    )
  }

  const savedRow = (rows ?? []).find((row) => row.week_start === weekStart)
  const previousRow = (rows ?? []).find((row) => row.week_start === previousStart)

  return (
    <Shell email={user.email ?? ''} profile={profile}>
      <RosterEditor
        key={weekStart}
        live
        weekStart={weekStart}
        schedule={(staff.weekly_schedule ?? {}) as WeeklySchedule}
        saved={savedRow ? rowMap(savedRow.slots, weekStart) : null}
        previous={previousRow ? rowMap(previousRow.slots, previousStart) : null}
        status={savedRow ? asStatus(savedRow.status) : null}
        reviewNote={typeof savedRow?.review_note === 'string' ? savedRow.review_note : null}
        hasApproved={savedRow?.approved_slots != null}
        approval={approval}
      />
    </Shell>
  )
}
