import { createServerClient } from '@supabase/ssr'
import { cookies } from 'next/headers'
import { supabaseEnv } from '../env'

export function createClient() {
  const env = supabaseEnv()
  if (!env) throw new Error('Supabase is not configured')
  const cookieStore = cookies()

  return createServerClient(env.url, env.key, {
    cookies: {
      getAll() {
        return cookieStore.getAll()
      },
      setAll(cookiesToSet) {
        try {
          cookiesToSet.forEach(({ name, value, options }) => {
            cookieStore.set(name, value, options)
          })
        } catch {
          // Server Components cannot set cookies. The middleware refreshes the session.
        }
      },
    },
  })
}
