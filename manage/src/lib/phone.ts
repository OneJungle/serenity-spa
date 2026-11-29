export function normalizePhone(raw: string): string | null {
  let digits = raw.replace(/\D/g, '')
  if (digits.length === 8) digits = `852${digits}`
  if (digits.length < 10 || digits.length > 15) return null
  return digits
}
