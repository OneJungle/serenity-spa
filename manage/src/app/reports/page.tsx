import Link from 'next/link'
import { redirect } from 'next/navigation'
import { Shell } from '@/components/shell'
import { defaultCommission } from '@/lib/commission'
import { supabaseEnv } from '@/lib/env'
import { humanError } from '@/lib/errors'
import { ROSTER, SERVICES } from '@/lib/roster'
import { buildReport, type ReportBooking } from '@/lib/report'
import { requireSession } from '@/lib/session'
import { dayRange, formatReportRange, hkd, isValidDate, monthBounds, todayHkt } from '@/lib/time'

export const dynamic = 'force-dynamic'

function one<T>(value: T | T[] | null | undefined): T | null {
  if (!value) return null
  return Array.isArray(value) ? (value[0] ?? null) : value
}

function previewBookings(): ReportBooking[] {
  const kai = ROSTER[0]
  const leo = ROSTER[1]
  const classic = SERVICES[0]
  const deep = SERVICES[1]
  return [
    { staffId: kai.id, staffName: kai.name, serviceId: classic.id, serviceName: classic.name, price: classic.price, commission: classic.commission ?? 0 },
    { staffId: kai.id, staffName: kai.name, serviceId: classic.id, serviceName: classic.name, price: classic.price, commission: classic.commission ?? 0 },
    { staffId: leo.id, staffName: leo.name, serviceId: deep.id, serviceName: deep.name, price: deep.price, commission: deep.commission ?? 0 },
  ]
}

export default async function ReportsPage({ searchParams }: { searchParams: { from?: string; to?: string } }) {
  const bounds = monthBounds(todayHkt())
  const from = isValidDate(searchParams.from) ? searchParams.from : bounds.from
  const to = isValidDate(searchParams.to) ? searchParams.to : bounds.to
  if (from > to) redirect(`/reports?from=${to}&to=${from}`)

  const catalog = SERVICES.map((service) => ({ id: service.id, name: service.name, commission: service.commission ?? defaultCommission(service.id) }))

  if (!supabaseEnv()) {
    const report = buildReport(
      previewBookings(),
      ROSTER.map((member) => ({ id: member.id, name: member.name })),
      catalog,
    )
    return (
      <Shell email="preview@one-j.example" profile={{ role: 'admin', staff_id: null, display_name: '預覽' }} preview>
        <ReportView from={from} to={to} report={report} rates={catalog} stored />
      </Shell>
    )
  }

  const { user, profile, supabase } = await requireSession()
  if (!profile || profile.role !== 'admin') redirect('/')

  const rangeStart = dayRange(from).start
  const rangeEnd = dayRange(to).end
  const bookingSelect =
    'id, staff_id, service_id, status, commission, service:services(name, price), staff:staff(name)'

  const [staffResult, serviceResult, bookingResult] = await Promise.all([
    supabase.from('staff').select('id, name').eq('active', true).order('name'),
    supabase.from('services').select('id, name, price, commission').eq('active', true).order('duration_minutes'),
    supabase.from('bookings').select(bookingSelect).gte('starts_at', rangeStart).lt('starts_at', rangeEnd).eq('status', 'completed'),
  ])

  let bookings = bookingResult.data
  let bookingError = bookingResult.error
  let stored = true
  if (bookingError && bookingError.message.toLowerCase().includes('commission')) {
    stored = false
    const fallback = await supabase
      .from('bookings')
      .select('id, staff_id, service_id, status, service:services(name, price), staff:staff(name)')
      .gte('starts_at', rangeStart)
      .lt('starts_at', rangeEnd)
      .eq('status', 'completed')
    bookings = fallback.data as typeof bookings
    bookingError = fallback.error
  }

  let services = serviceResult.data
  let serviceError = serviceResult.error
  if (serviceError && serviceError.message.toLowerCase().includes('commission')) {
    stored = false
    const fallback = await supabase.from('services').select('id, name, price').eq('active', true).order('duration_minutes')
    services = fallback.data as typeof services
    serviceError = fallback.error
  }

  if (staffResult.error || serviceError || bookingError) {
    return (
      <Shell email={user.email ?? ''} profile={profile}>
        <p className="panel px-6 py-8 text-sm">{humanError(staffResult.error?.message || serviceError?.message || bookingError?.message || '')}</p>
      </Shell>
    )
  }

  const rates = ((services ?? []) as Array<{ id: string; name: string; price: number | string; commission?: number | string | null }>).map((service) => ({
    id: service.id,
    name: service.name,
    commission: service.commission == null || service.commission === '' ? defaultCommission(service.id) : Number(service.commission),
  }))
  const rateById = new Map(rates.map((service) => [service.id, service.commission]))

  const rows: ReportBooking[] = ((bookings ?? []) as Array<{
    staff_id: string
    service_id: string
    commission?: number | string | null
    service: { name: string; price: number | string } | { name: string; price: number | string }[] | null
    staff: { name: string } | { name: string }[] | null
  }>).flatMap((row) => {
    const service = one(row.service)
    const staff = one(row.staff)
    if (!service || !staff) return []
    const commission = stored && row.commission != null && row.commission !== '' ? Number(row.commission) : (rateById.get(row.service_id) ?? defaultCommission(row.service_id))
    return [
      {
        staffId: row.staff_id,
        staffName: staff.name,
        serviceId: row.service_id,
        serviceName: service.name,
        price: Number(service.price),
        commission,
      },
    ]
  })

  const report = buildReport(
    rows,
    ((staffResult.data ?? []) as Array<{ id: string; name: string }>).map((member) => ({ id: member.id, name: member.name })),
    rates,
  )

  return (
    <Shell email={user.email ?? ''} profile={profile}>
      <ReportView from={from} to={to} report={report} rates={rates.length > 0 ? rates : catalog} stored={stored} />
    </Shell>
  )
}

function ReportView({
  from,
  to,
  report,
  rates,
  stored,
}: {
  from: string
  to: string
  report: ReturnType<typeof buildReport>
  rates: { id: string; name: string; commission: number }[]
  stored: boolean
}) {
  const leaders = report.services.filter((service) => service.top)
  const totals = report.payroll.reduce(
    (sum, row) => {
      sum.jobs += row.jobs
      sum.commission += row.commission
      for (const service of report.services) sum.byService[service.serviceId] = (sum.byService[service.serviceId] ?? 0) + (row.byService[service.serviceId] ?? 0)
      return sum
    },
    { jobs: 0, commission: 0, byService: {} as Record<string, number> },
  )

  return (
    <div>
      <div className="mb-4 flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="font-display text-4xl text-cream">報表</h1>
          <p className="mt-1 text-sm text-ash">{formatReportRange(from, to)} · 只計已完成的預約</p>
        </div>
      </div>

      <form action="/reports" className="panel mb-4 flex flex-wrap items-end gap-3 px-4 py-4">
        <label className="text-sm text-ash">
          由
          <input className="field mt-1 min-h-12" type="date" name="from" defaultValue={from} required />
        </label>
        <label className="text-sm text-ash">
          至
          <input className="field mt-1 min-h-12" type="date" name="to" defaultValue={to} required />
        </label>
        <button className="btn btn-solid min-h-12" type="submit">
          查詢
        </button>
        <Link className="btn min-h-12" href={`/reports?from=${monthBounds(todayHkt()).from}&to=${monthBounds(todayHkt()).to}`}>
          本月
        </Link>
      </form>

      <section className="panel mb-4 px-5 py-5">
        <p className="text-sm text-ash">總生意額</p>
        <p className="num mt-1 text-5xl">{hkd(report.revenue)}</p>
        <p className="mt-2 text-sm text-ash">{report.jobs} 張已完成預約</p>
      </section>

      <section className="panel mb-4 overflow-hidden">
        <div className="px-5 pt-5">
          <h2 className="font-display text-2xl text-cream">師傅出糧</h2>
          <p className="mt-1 text-sm text-ash">應出糧是每張已完成預約的佣金加總。</p>
        </div>
        <div className="mt-3 overflow-x-auto">
          <table className="w-full min-w-[40rem] text-left text-sm">
            <thead className="text-ash">
              <tr>
                <th className="px-5 py-2 font-medium">師傅</th>
                <th className="px-3 py-2 font-medium">單數</th>
                {report.services.map((service) => (
                  <th key={service.serviceId} className="px-3 py-2 font-medium">
                    {service.name}
                  </th>
                ))}
                <th className="px-5 py-2 text-right font-medium">應出糧</th>
              </tr>
            </thead>
            <tbody>
              {report.payroll.map((row) => (
                <tr key={row.staffId} className="border-t border-ember-700">
                  <td className="px-5 py-3 text-cream">{row.name}</td>
                  <td className="px-3 py-3">{row.jobs}</td>
                  {report.services.map((service) => (
                    <td key={service.serviceId} className="px-3 py-3">
                      {row.byService[service.serviceId] ?? 0}
                    </td>
                  ))}
                  <td className="num px-5 py-3 text-right">{hkd(row.commission)}</td>
                </tr>
              ))}
              <tr className="border-t border-bronze-500/40 text-cream">
                <td className="px-5 py-3">合計</td>
                <td className="px-3 py-3">{totals.jobs}</td>
                {report.services.map((service) => (
                  <td key={service.serviceId} className="px-3 py-3">
                    {totals.byService[service.serviceId] ?? 0}
                  </td>
                ))}
                <td className="num px-5 py-3 text-right">{hkd(totals.commission)}</td>
              </tr>
            </tbody>
          </table>
        </div>
      </section>

      <section className="panel px-5 py-5">
        <h2 className="font-display text-2xl text-cream">服務統計</h2>
        <p className="mt-2 text-sm text-cream">
          {leaders.length > 0 ? `最多人做：${leaders.map((service) => `${service.name}（${service.count} 單）`).join('、')}` : '這個範圍沒有已完成的預約。'}
        </p>
        <div className="mt-3 overflow-x-auto">
          <table className="w-full min-w-[24rem] text-left text-sm">
            <thead className="text-ash">
              <tr>
                <th className="py-2 font-medium">服務</th>
                <th className="px-3 py-2 font-medium">單數</th>
                <th className="py-2 text-right font-medium">總收入</th>
              </tr>
            </thead>
            <tbody>
              {report.services.map((service) => (
                <tr key={service.serviceId} className="border-t border-ember-700">
                  <td className="py-3 text-cream">
                    {service.name}
                    {service.top ? <span className="ml-2 text-xs text-peach">最多</span> : null}
                  </td>
                  <td className="px-3 py-3">{service.count}</td>
                  <td className="num py-3 text-right">{hkd(service.revenue)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p className="mt-4 text-xs leading-5 text-ash">
          {`${stored ? '新預約會鎖住當時的服務佣金。' : '佣金欄尚未寫入資料庫，報表暫時用服務預設佣金。'}${rates.map((service) => `${service.name} 每單 ${hkd(service.commission)}`).join('，')}。`}
        </p>
      </section>
    </div>
  )
}
