// Global search inside Reports: by reference number, file number or name. Returns employees (with leave balance), letters and requests.
import { LEAVE_ALLOWANCE, usedPaid } from '../../../shared/leave'
export default defineEventHandler(async (event) => {
  await requireUser(event)
  const q = String(getQuery(event).q || '').trim().slice(0, 100)
  if (!q) return { employees: [], letters: [] }
  const like = `%${q}%`
  const [emps] = await db().query('SELECT file_no,name_en,name_ar,status FROM employees WHERE file_no LIKE ? OR name_en LIKE ? OR name_ar LIKE ? ORDER BY CAST(file_no AS UNSIGNED), file_no LIMIT 10', [like, like, like]) as any
  const [recs] = await db().query("SELECT r.employee_file_no f, r.ltype, r.start_date, r.end_date FROM leave_records r JOIN letters l ON l.id=r.letter_id WHERE l.status='issued'") as any
  const by: Record<string, any[]> = {}; for (const r of recs as any[]) (by[r.f] ||= []).push({ ltype: r.ltype, start_date: String(r.start_date).slice(0, 10), end_date: String(r.end_date).slice(0, 10) })
  const [docs] = await db().query('SELECT file_no, COUNT(*) n FROM employee_documents WHERE deleted_at IS NULL GROUP BY file_no') as any
  const docN: Record<string, number> = {}; for (const d of docs as any[]) docN[d.file_no] = Number(d.n)
  const employees = (emps as any[]).map(e => ({ ...e, balance: LEAVE_ALLOWANCE - usedPaid(by[e.file_no] || []), docs: docN[e.file_no] || 0 }))
  const [letters] = await db().query('SELECT id,ref_no,type,employee_file_no,employee_name,status,approval FROM letters WHERE ref_no LIKE ? OR employee_name LIKE ? OR employee_file_no LIKE ? ORDER BY id DESC LIMIT 20', [like, like, like]) as any
  return { employees, letters }
})
