import { redirect } from 'next/navigation'
import { createClient } from './supabase/server'
import type { Profile } from './types'

export async function requireSession() {
  const supabase = createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()
  if (!user) redirect('/login')

  const { data } = await supabase
    .from('profiles')
    .select('role, staff_id, display_name')
    .eq('id', user.id)
    .maybeSingle()

  return {
    supabase,
    user,
    profile: (data as Profile | null) ?? null,
  }
}
