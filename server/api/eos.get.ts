import { z } from 'zod'
import { eos, leaveEncashment } from '../../shared/eos'
import { LEAVE_ALLOWANCE, usedPaid } from '../../shared/leave'
// End-of-service calculation, exactly the office Excel formulas (shared/eos.ts). Dates dd/mm/yyyy in the UI, ISO here.
const Q = z.object({ file_no: z.string().min(1).max(20), end: z.string().regex(/^\d{4}-\d{2}-\d{2}$/), unpaid: z.coerce.number().min(0).max(3650).default(0), basic: z.coerce.number().min(0).max(10000000).optional() })
export default defineEventHandler(async (event) => {
  await requireUser(event)
  const q = Q.safeParse(getQuery(event)); if (!q.success) throw createError({ statusCode: 422, statusMessage: 'invalid' })
  const [rows] = await db().execute('SELECT file_no,name_en,name_ar,join_date,basic_salary,total_salary FROM employees WHERE file_no=?', [q.data.file_no]) as any
  const e = rows[0]; if (!e) throw createError({ statusCode: 404, statusMessage: 'not_found' })
  if (!e.join_date) throw createError({ statusCode: 422, statusMessage: 'no_join_date' })
  const basic = q.data.basic ?? Number(e.basic_salary ?? 0)
  if (!basic) throw createError({ statusCode: 422, statusMessage: 'no_basic' })
  const r = eos(String(e.join_date).slice(0, 10), q.data.end, q.data.unpaid, basic)
  const recs = await recsFor(db(), q.data.file_no)
  const remaining = LEAVE_ALLOWANCE - usedPaid(recs)
  return { employee: { file_no: e.file_no, name_en: e.name_en, name_ar: e.name_ar, join_date: String(e.join_date).slice(0, 10) }, basic, unpaid: q.data.unpaid, ...r, leave: leaveEncashment(basic, remaining), grand: r2local(r.final + leaveEncashment(basic, remaining).amount) }
})
const r2local = (n: number) => Math.round((n + Number.EPSILON) * 100) / 100
