import { nationalityMatches } from '../../../shared/nationalities'
export default defineEventHandler(async (event) => {
  await requireUser(event)
  const gq = getQuery(event), q = String(gq.q || '').trim(), allowEnded = gq.type === 'exp'
  if (q.length < 1) return []
  const l = `%${q}%`; const nats = nationalityMatches(q)
  const [rows] = await db().execute(`SELECT file_no,name_en,name_ar,job_title,job_title_ar,passport_expiry,gender,status,nationality,passport_no,emirates_id_no,DATE_FORMAT(date_of_birth,'%Y-%m-%d') AS dob FROM employees WHERE is_test=0 ${allowEnded ? '' : 'AND status<>"ended"'} AND (file_no LIKE ? OR name_en LIKE ? OR name_ar LIKE ? OR job_title LIKE ? OR job_title_ar LIKE ? OR nationality LIKE ?${nats.length ? ` OR nationality IN (${nats.map(() => '?').join(',')})` : ''}) ORDER BY CAST(file_no AS UNSIGNED), file_no LIMIT 10`, [l, l, l, l, l, l, ...nats]) as any
  return rows
})
