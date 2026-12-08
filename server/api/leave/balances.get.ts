import { LEAVE_ALLOWANCE, usedPaid, twoYearTotal } from '../../../shared/leave'
// Leave balances for everyone (60 days from 01/01/2026 minus approved paid leave). Search by file number or name.
export default defineEventHandler(async (event) => {
  await requireUser(event)
  const q = String(getQuery(event).q || '').slice(0, 100)
  const [emps] = await db().query("SELECT file_no,name_en,name_ar FROM employees WHERE status<>'ended' AND (? = '' OR file_no LIKE ? OR name_en LIKE ? OR name_ar LIKE ?) ORDER BY CAST(file_no AS UNSIGNED), file_no LIMIT 400", [q, `%${q}%`, `%${q}%`, `%${q}%`]) as any
  const [recs] = await db().query("SELECT r.employee_file_no f, r.ltype, r.start_date, r.end_date FROM leave_records r JOIN letters l ON l.id=r.letter_id WHERE l.status='issued'") as any
  const by: Record<string, any[]> = {}; for (const r of recs) (by[r.f] ||= []).push({ ltype: r.ltype, start_date: String(r.start_date).slice(0, 10), end_date: String(r.end_date).slice(0, 10) })
  const today = new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Dubai' })
  return emps.map((e: any) => { const r = by[e.file_no] || []; return { file_no: e.file_no, name_en: e.name_en, name_ar: e.name_ar, used: usedPaid(r), balance: LEAVE_ALLOWANCE - usedPaid(r), total2y: twoYearTotal(r, today), requests: r.length } })
})
