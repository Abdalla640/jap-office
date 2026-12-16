import { nearestExpiryAlertSql, expiredAlertSql } from '../../../shared/expiryAlerts'
import { nationalityMatches } from '../../../shared/nationalities'
import { z } from 'zod'
const Q = z.object({ q: z.string().max(100).optional(), status: z.enum(['active','leave','ended']).optional(), exp: z.enum(['expired','30','60','90']).optional(), nationality: z.string().max(80).optional(), page: z.coerce.number().int().min(1).default(1), size: z.coerce.number().int().min(1).max(10000).default(25) })
export default defineEventHandler(async (event) => {
  await requireUser(event)
  const q = Q.parse(getQuery(event))
  const where: string[] = ['is_test=0']; const args: any[] = []
  if (q.q) { const l = `%${q.q}%`; const nats = nationalityMatches(q.q); where.push(`(file_no LIKE ? OR name_en LIKE ? OR name_ar LIKE ? OR job_title LIKE ? OR job_title_ar LIKE ? OR nationality LIKE ?${nats.length ? ` OR nationality IN (${nats.map(() => '?').join(',')})` : ''})`); args.push(l, l, l, l, l, l, ...nats) }
  // Ended staff live in the archive: the main list never includes them; they appear only when status=ended is asked for (the archive view).
  if (q.nationality) { where.push('nationality=?'); args.push(q.nationality) }
  if (q.status) { where.push('status=?'); args.push(q.status) } else where.push("status<>'ended'")
  if (q.exp) {
    const m = nearestExpiryAlertSql
    where.push("status<>'ended'"); where.push(q.exp === 'expired' ? expiredAlertSql : `${m} BETWEEN CURDATE() AND DATE_ADD(CURDATE(), INTERVAL ${Number(q.exp)} DAY)`)
  }
  const w = where.length ? 'WHERE ' + where.join(' AND ') : ''
  const [[t]] = await db().query(`SELECT COUNT(*) c FROM employees ${w}`, args) as any
  // Stat cards above the table (his Dec 9 approval: total, active, on leave, expired)
  const sq = async (sql: string) => ((await db().query(sql)) as any)[0][0].c as number
  const stats = {
    total: await sq("SELECT COUNT(*) c FROM employees WHERE is_test=0 AND status<>'ended'"),
    archived: await sq("SELECT COUNT(*) c FROM employees WHERE is_test=0 AND status='ended'"),
    active: await sq("SELECT COUNT(*) c FROM employees WHERE status='active' AND is_test=0"),
    leave: await sq("SELECT COUNT(*) c FROM employees WHERE status='leave' AND is_test=0"),
    expired: await sq(`SELECT COUNT(*) c FROM employees WHERE status<>'ended' AND is_test=0 AND ${expiredAlertSql}`)
  }
  const [rows] = await db().query(`SELECT file_no,name_en,name_ar,nationality,job_title,job_title_ar,work_place_ar,work_place_en,passport_expiry,emirates_id_expiry,visa_expiry,status,cancelled_on,EXISTS(SELECT 1 FROM employee_documents ed WHERE ed.file_no=employees.file_no AND ed.kind='photo' AND ed.deleted_at IS NULL) AS has_photo FROM employees ${w} ORDER BY CAST(file_no AS UNSIGNED), file_no LIMIT ? OFFSET ?`, [...args, q.size, (q.page - 1) * q.size]) as any
  const [nats] = await db().query("SELECT nationality, COUNT(*) c FROM employees WHERE is_test=0 AND status<>'ended' AND nationality IS NOT NULL AND nationality<>'' GROUP BY nationality ORDER BY c DESC, nationality") as any
  return { total: t.c, page: q.page, size: q.size, rows, stats, nationalities: nats }
})
