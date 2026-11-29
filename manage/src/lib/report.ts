export type ReportBooking = {
  staffId: string
  staffName: string
  serviceId: string
  serviceName: string
  price: number
  commission: number
}

export type PayrollRow = {
  staffId: string
  name: string
  jobs: number
  byService: Record<string, number>
  commission: number
}

export type ServiceStat = {
  serviceId: string
  name: string
  count: number
  revenue: number
  top: boolean
}

export type ShopReport = {
  revenue: number
  jobs: number
  payroll: PayrollRow[]
  services: ServiceStat[]
}

export function buildReport(
  bookings: ReportBooking[],
  staff: { id: string; name: string }[],
  services: { id: string; name: string }[],
): ShopReport {
  const names = new Map(staff.map((member) => [member.id, member.name]))
  for (const booking of bookings) {
    if (!names.has(booking.staffId)) names.set(booking.staffId, booking.staffName)
  }

  const catalog = [...services]
  const seen = new Set(catalog.map((service) => service.id))
  for (const booking of bookings) {
    if (seen.has(booking.serviceId)) continue
    catalog.push({ id: booking.serviceId, name: booking.serviceName })
    seen.add(booking.serviceId)
  }

  const payroll = [...names.entries()]
    .map(([staffId, name]) => {
      const mine = bookings.filter((booking) => booking.staffId === staffId)
      const byService: Record<string, number> = {}
      for (const service of catalog) byService[service.id] = 0
      let commission = 0
      for (const booking of mine) {
        byService[booking.serviceId] = (byService[booking.serviceId] ?? 0) + 1
        commission += booking.commission
      }
      return { staffId, name, jobs: mine.length, byService, commission }
    })
    .sort((a, b) => a.name.localeCompare(b.name, 'en'))

  const stats: ServiceStat[] = catalog.map((service) => {
    const mine = bookings.filter((booking) => booking.serviceId === service.id)
    return {
      serviceId: service.id,
      name: service.name,
      count: mine.length,
      revenue: mine.reduce((sum, booking) => sum + booking.price, 0),
      top: false,
    }
  })
  const busiest = stats.reduce((highest, service) => Math.max(highest, service.count), 0)
  if (busiest > 0) {
    for (const service of stats) service.top = service.count === busiest
  }

  return {
    revenue: bookings.reduce((sum, booking) => sum + booking.price, 0),
    jobs: bookings.length,
    payroll,
    services: stats,
  }
}
