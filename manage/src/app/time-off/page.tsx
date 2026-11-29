import { redirect } from 'next/navigation'
import { TimeOffManager } from './time-off-manager'
import { Shell } from '@/components/shell'
import { buildDemo } from '@/lib/demo'
import { supabaseEnv } from '@/lib/env'
import { requireSession } from '@/lib/session'
import { todayHkt } from '@/lib/time'
import type { TimeOff } from '@/lib/types'

export const dynamic = 'force-dynamic'

export default async function TimeOffPage() {
  if (!supabaseEnv()) {
    const demo = buildDemo(todayHkt())
    return (
      <Shell email="preview@one-j.example" profile={{ role: 'admin', staff_id: null, display_name: '預覽' }} preview>
        <TimeOffManager
          mode="demo"
          staff={demo.roster.map((member) => ({ id: member.id, name: member.name }))}
          items={demo.timeOff}
        />
      </Shell>
    )
  }

  const { user, profile, supabase } = await requireSession()
  if (!profile || (profile.role !== 'admin' && profile.role !== 'receptionist')) redirect('/')

  const [{ data: staff, error: staffError }, { data: rows, error: timeError }] = await Promise.all([
    supabase.from('staff').select('id, name').eq('active', true).order('name'),
    supabase
      .from('time_off')
      .select('id, staff_id, starts_at, ends_at, reason, staff:staff(name)')
      .gte('ends_at', new Date().toISOString())
      .order('starts_at'),
  ])

  if (staffError || timeError) {
    return (
      <Shell email={user.email ?? ''} profile={profile}>
        <p className="panel px-6 py-8 text-sm">讀取放假紀錄失敗。</p>
      </Shell>
    )
  }

  const items: TimeOff[] = (rows ?? []).map((row) => {
    const related = row.staff as { name: string } | { name: string }[] | null
    const staffRow = Array.isArray(related) ? related[0] : related
    return {
      id: row.id as string,
      staff_id: row.staff_id as string,
      staff_name: staffRow?.name ?? '師傅',
      starts_at: row.starts_at as string,
      ends_at: row.ends_at as string,
      reason: (row.reason as string) ?? '',
    }
  })

  return (
    <Shell email={user.email ?? ''} profile={profile}>
      <TimeOffManager
        mode="live"
        staff={(staff ?? []).map((member) => ({ id: member.id as string, name: member.name as string }))}
        items={items}
      />
    </Shell>
  )
}
