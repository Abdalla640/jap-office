// Garage (الجراج) pure helpers — Darb fleet, fines and wallet (Abdullah, 2026-12-16).
export type ExpiryState = 'expired' | 'soon' | 'ok' | 'unknown'
export function expiryState(date: string | null | undefined, today = new Date()): ExpiryState {
  if (!date) return 'unknown'
  const d = new Date(String(date).slice(0, 10) + 'T00:00:00')
  if (isNaN(d.getTime())) return 'unknown'
  const t = new Date(today); t.setHours(0, 0, 0, 0)
  const days = Math.round((d.getTime() - t.getTime()) / 86400000)
  return days < 0 ? 'expired' : days <= 90 ? 'soon' : 'ok'
}
export function daysTo(date: string | null | undefined, today = new Date()): number | null {
  if (!date) return null
  const d = new Date(String(date).slice(0, 10) + 'T00:00:00')
  if (isNaN(d.getTime())) return null
  const t = new Date(today); t.setHours(0, 0, 0, 0)
  return Math.round((d.getTime() - t.getTime()) / 86400000)
}
// Weekly Darb sync is due when the last successful sync is 7+ days old (or never ran).
export function syncDue(lastSyncAt: string | null | undefined, now = new Date()): boolean {
  if (!lastSyncAt) return true
  const d = new Date(String(lastSyncAt).replace(' ', 'T'))
  if (isNaN(d.getTime())) return true
  return now.getTime() - d.getTime() >= 7 * 86400000
}
export type VehicleType = 'car' | 'boat_trailer'
// Boat trailers (مقطورات القوارب): Darb marks them by plate code مقطورة or a
// chassis ending in TRAILER; an explicit vehicle_type always wins.
export function vehicleType(v: any): VehicleType {
  if (v?.vehicle_type === 'boat_trailer' || v?.vehicle_type === 'car') return v.vehicle_type
  const s = `${v?.plate_code ?? ''} ${v?.chassis ?? ''} ${v?.category ?? ''}`.toUpperCase()
  return s.includes('مقطورة') || s.includes('TRAILER') || s.includes('BOAT') ? 'boat_trailer' : 'car'
}
export const plateKey = (code: unknown, no: unknown) =>
  `${String(code ?? '').trim().toUpperCase()} ${String(no ?? '').trim()}`.trim()
// Instant garage search (Abdullah 2026-12-16): plate with/without space or
// letter, chassis, make/model, user, type — Arabic and English.
const AR_DIGITS = '٠١٢٣٤٥٦٧٨٩'
export function normSearch(s: unknown): string {
  return String(s ?? '').toLowerCase()
    .replace(/[٠-٩]/g, d => String(AR_DIGITS.indexOf(d)))
    .replace(/[إأآا]/g, 'ا').replace(/ة/g, 'ه').replace(/ى/g, 'ي').replace(/ؤ/g, 'و').replace(/ئ/g, 'ي')
    .replace(/[^a-z0-9\u0600-\u06ff]/g, '')
}
const TYPE_WORDS: Record<string, string[]> = {
  car: ['car', 'cars', 'سياره', 'سيارات', 'مركبه', 'مركبات'],
  boat_trailer: ['trailer', 'trailers', 'boat', 'مقطوره', 'مقطورات', 'قارب', 'قوارب', 'تريلا'],
}
export function vehicleMatches(v: any, query: string): boolean {
  const q = normSearch(query)
  if (!q) return true
  const type = vehicleType(v)
  const fields = [
    v?.plate_code, v?.plate_no, `${v?.plate_code ?? ''}${v?.plate_no ?? ''}`,
    `${v?.plate_no ?? ''}${v?.plate_code ?? ''}`, v?.chassis, v?.make, v?.model,
    v?.user_name, v?.color, v?.emirate, v?.year, ...TYPE_WORDS[type],
  ]
  return fields.some(f => normSearch(f).includes(q))
    || normSearch(fields.join(' ')).includes(q)
}
