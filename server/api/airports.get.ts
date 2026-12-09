import airports from '../../shared/airports.json'
// Travel destination options: the airports of the employee's nationality country (his Dec 9 decision, generalized to every employee).
const ALIAS: Record<string, string> = { 'u s a': 'U S A', usa: 'U S A', 'united states': 'U S A', uae: 'United Arab Emirates', 'united arab emirates': 'United Arab Emirates' }
const title = (s: string) => s.toLowerCase().replace(/\b\w/g, c => c.toUpperCase())
function resolve(nat: string): string {
  const k = String(nat || '').trim().toLowerCase().replace(/\s+/g, ' ')
  if (!k) return ''
  if (ALIAS[k]) return ALIAS[k]
  const t = title(k)
  return (airports as any)[t] ? t : ''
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
