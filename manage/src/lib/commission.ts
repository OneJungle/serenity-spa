import { SERVICE_60, SERVICE_90 } from './types'

/** Therapist pay locked onto a booking from the service rate at the time it is created. */
export const COMMISSION_BY_SERVICE: Record<string, number> = {
  [SERVICE_60]: 200,
  [SERVICE_90]: 240,
}

export function defaultCommission(serviceId: string): number {
  return COMMISSION_BY_SERVICE[serviceId] ?? 0
}
