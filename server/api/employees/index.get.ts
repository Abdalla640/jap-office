import { z } from 'zod'
const Q = z.object({ q: z.string().max(100).optional(), status: z.enum(['active','leave','ended']).optional(), exp: z.enum(['expired','30','60','90']).optional(), page: z.coerce.number().int().min(1).default(1), size: z.coerce.number().int().min(1).max(10000).default(25) })
export default defineEventHandler(async (event) => {
  await requireUser(event)
  const q = Q.parse(getQuery(event))
  const where: string[] = ['is_test=0']; const args: any[] = []
  if (q.q) { where.push('(file_no LIKE ? OR name_en LIKE ? OR name_ar LIKE ?)'); const l = `%${q.q}%`; args.push(l, l, l) }
  if (q.status) { where.push('status=?'); args.push(q.status) }
  if (q.exp) {
    const m = "LEAST(IFNULL(passport_expiry,'9999-12-31'),IFNULL(emirates_id_expiry,'9999-12-31'),IFNULL(visa_expiry,'9999-12-31'))"
    where.push("status<>'ended'"); where.push(q.exp === 'expired' ? `${m}<CURDATE()` : `${m} BETWEEN CURDATE() AND DATE_ADD(CURDATE(), INTERVAL ${Number(q.exp)} DAY)`)
  }
  const w = where.length ? 'WHERE ' + where.join(' AND ') : ''
  const [[t]] = await db().query(`SELECT COUNT(*) c FROM employees ${w}`, args) as any
  // Stat cards above the table (his Dec 9 approval: total, active, on leave, expired)
  const sq = async (sql: string) => ((await db().query(sql)) as any)[0][0].c as number
  const stats = {
    total: await sq("SELECT COUNT(*) c FROM employees WHERE is_test=0"),
    active: await sq("SELECT COUNT(*) c FROM employees WHERE status='active' AND is_test=0"),
    leave: await sq("SELECT COUNT(*) c FROM employees WHERE status='leave' AND is_test=0"),
    expired: await sq(`SELECT COUNT(*) c FROM employees WHERE status<>'ended' AND is_test=0 AND ((passport_expiry IS NOT NULL AND passport_expiry<CURDATE()) OR (under_renewal=0 AND ((emirates_id_expiry IS NOT NULL AND emirates_id_expiry<CURDATE()) OR (visa_expiry IS NOT NULL AND visa_expiry<CURDATE()))))`)
  }
  const [rows] = await db().query(`SELECT file_no,name_en,name_ar,nationality,job_title,work_place_ar,work_place_en,passport_expiry,emirates_id_expiry,visa_expiry,status,cancelled_on,EXISTS(SELECT 1 FROM employee_documents ed WHERE ed.file_no=employees.file_no AND ed.kind='photo' AND ed.deleted_at IS NULL) AS has_photo FROM employees ${w} ORDER BY CAST(file_no AS UNSIGNED), file_no LIMIT ? OFFSET ?`, [...args, q.size, (q.page - 1) * q.size]) as any
  return { total: t.c, page: q.page, size: q.size, rows , stats }
})
