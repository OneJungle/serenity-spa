'use client'

import { useEffect } from 'react'
import { useRouter } from 'next/navigation'
import { createClient } from '@/lib/supabase/client'

export function BookingRealtime({ staffId }: { staffId?: string | null }) {
  const router = useRouter()

  useEffect(() => {
    const supabase = createClient()
    const filter = staffId ? { filter: `staff_id=eq.${staffId}` } : {}
    const channel = supabase
      .channel(staffId ? `bookings-insert-${staffId}` : 'bookings-insert')
      .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'bookings', ...filter }, () => {
        router.refresh()
      })
      .on('postgres_changes', { event: 'UPDATE', schema: 'public', table: 'bookings', ...filter }, () => {
        router.refresh()
      })
      .subscribe()

    return () => {
      void supabase.removeChannel(channel)
    }
  }, [router, staffId])

  return null
}
