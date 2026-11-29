import { redirect } from 'next/navigation'
import { BookingForm } from './booking-form'
import { Shell } from '@/components/shell'
import { buildDemo } from '@/lib/demo'
import { supabaseEnv } from '@/lib/env'
import { requireSession } from '@/lib/session'
import { isValidDate, todayHkt } from '@/lib/time'
import type { Service } from '@/lib/types'

export const dynamic = 'force-dynamic'

export default async function NewBookingPage({ searchParams }: { searchParams: { date?: string } }) {
  const date = isValidDate(searchParams.date) ? searchParams.date : todayHkt()

  if (!supabaseEnv()) {
    const demo = buildDemo(date)
    return (
      <Shell email="preview@one-j.example" profile={{ role: 'admin', staff_id: null, display_name: '預覽' }} preview>
        <h1 className="mb-4 font-display text-4xl">新預約</h1>
        <BookingForm
          mode="demo"
          initialDate={date}
          services={demo.services}
          staff={demo.roster.map((member) => ({ id: member.id, name: member.name, serviceIds: member.serviceIds }))}
        />
      </Shell>
    )
  }

  const { user, profile, supabase } = await requireSession()
  if (!profile || (profile.role !== 'admin' && profile.role !== 'receptionist')) redirect('/')

  const [{ data: services, error: serviceError }, { data: staff, error: staffError }] = await Promise.all([
    supabase.from('services').select('id, name, price, duration_minutes').eq('active', true).order('duration_minutes'),
    supabase.from('staff').select('id, name, staff_services(service_id)').eq('active', true).order('name'),
  ])

  if (serviceError || staffError || !services) {
    return (
      <Shell email={user.email ?? ''} profile={profile}>
        <p className="panel px-6 py-8 text-sm">讀取服務或師傅失敗。</p>
      </Shell>
    )
  }

  const options = (staff ?? []).map((member) => {
    const links = member.staff_services as { service_id: string }[] | { service_id: string } | null
    const list = Array.isArray(links) ? links : links ? [links] : []
    return { id: member.id as string, name: member.name as string, serviceIds: list.map((link) => link.service_id) }
  })

  return (
    <Shell email={user.email ?? ''} profile={profile}>
      <h1 className="mb-4 font-display text-4xl">新預約</h1>
      <BookingForm
        mode="live"
        initialDate={date}
        services={(services as Array<{ id: string; name: string; price: number | string; duration_minutes: number }>).map((service) => ({
          ...(service as Service),
          price: Number(service.price),
        }))}
        staff={options}
      />
    </Shell>
  )
}
