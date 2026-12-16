import { nationalityMatches } from '../../shared/nationalities'
// Global search (approved design items 4 + 10): employees, letters, payroll.
export default defineEventHandler(async (event) => {
  await requireUser(event)
  const q = String(getQuery(event).q || '').trim()
  if (q.length < 2) return { employees: [], letters: [], payroll: [], vehicles: [], notices: [] }
  const like = `%${q}%`
  const nats = nationalityMatches(q)
  const [employees] = await db().query(
    `SELECT file_no,name_ar,name_en,job_title,status FROM employees WHERE name_ar LIKE ? OR name_en LIKE ? OR file_no LIKE ? OR passport_no LIKE ? OR job_title LIKE ? OR job_title_ar LIKE ? OR nationality LIKE ?${nats.length ? ` OR nationality IN (${nats.map(() => '?').join(',')})` : ''} ORDER BY status='ended', file_no LIMIT 6`,
    [like, like, like, like, like, like, like, ...nats]) as any
  const [letters] = await db().query(
    `SELECT id,ref_no,type,employee_name,status,approval FROM letters WHERE ref_no LIKE ? OR employee_name LIKE ? OR employee_file_no LIKE ? ORDER BY id DESC LIMIT 6`,
    [like, like, like]) as any
  const [payroll] = await db().query(
    `SELECT p.month,p.employee_id,p.amount,p.channel,e.name_ar,e.name_en FROM payroll_current p LEFT JOIN employees e ON e.file_no=p.employee_id WHERE e.name_ar LIKE ? OR e.name_en LIKE ? OR p.employee_id LIKE ? ORDER BY p.month DESC LIMIT 6`,
    [like, like, like]) as any
  let vehicles:any[]=[],notices:any[]=[]
  try{[vehicles]=await db().query(`SELECT id,plate_code,plate_no,make,model,user_name,chassis FROM garage_vehicles WHERE plate_no LIKE ? OR chassis LIKE ? OR make LIKE ? OR model LIKE ? OR user_name LIKE ? LIMIT 6`,[like,like,like,like,like]) as any}catch{}
  try{[notices]=await db().query(`SELECT id,title_ar,title_en,link FROM office_notices WHERE title_ar LIKE ? OR title_en LIKE ? ORDER BY id DESC LIMIT 6`,[like,like]) as any}catch{}
  return { employees, letters, payroll, vehicles, notices }
})
