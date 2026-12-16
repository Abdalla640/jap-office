import airports from '../../shared/airports.json'
import { NATIONALITY_AR } from '../../shared/nationalities'
// Travel destination options: airports of the employee's nationality country,
// from the world airport list (all countries), nationality in Arabic or English.
const ALIAS: Record<string, string> = { 'u s a': 'United States', usa: 'United States', america: 'United States', uae: 'United Arab Emirates', uk: 'United Kingdom', britain: 'United Kingdom', turkey: 'Türkiye', korea: 'South Korea', burma: 'Myanmar', holland: 'Netherlands', iran: 'Iran', russia: 'Russia', syria: 'Syria', laos: 'Laos', vietnam: 'Vietnam', moldova: 'Moldova', tanzania: 'Tanzania', venezuela: 'Venezuela', bolivia: 'Bolivia', brunei: 'Brunei', palestine: 'Palestine' }
function resolve(nat: string): string {
  const raw = String(nat || '').trim()
  const k = raw.toLowerCase().replace(/\s+/g, ' ')
  if (!k) return ''
  if (ALIAS[k]) return (airports as any)[ALIAS[k]] ? ALIAS[k] : ''
  const keys = Object.keys(airports as any)
  const byEn = keys.find(c => c.toLowerCase() === k)
  if (byEn) return byEn
  const byAr = Object.keys(NATIONALITY_AR).find(en => NATIONALITY_AR[en] === raw && (airports as any)[en])
  return byAr || ''
}
export default defineEventHandler(async (event) => {
  await requireUser(event)
  const q = getQuery(event)
  let nat = String(q.nat || '')
  if (q.file_no) {
    const [rows] = await db().execute('SELECT nationality FROM employees WHERE file_no=?', [String(q.file_no)]) as any
    nat = rows[0]?.nationality || ''
  }
  const key = resolve(nat)
  return { nationality: nat, country: key, airports: key ? (airports as any)[key] : [] }
})
