import { z } from 'zod'
// Papers of the day (ورق اليوم): every paper issued on a Dubai date.
const Q = z.object({ date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/) })
export default defineEventHandler(async (event) => {
  await requireUser(event)
  const q = Q.safeParse(getQuery(event)); if (!q.success) throw createError({ statusCode: 422, statusMessage: 'invalid' })
  const [rows] = await db().execute(`SELECT id,ref_no,series,type,lang,employee_file_no,employee_name,issued_at FROM letters WHERE status='issued' AND DATE(issued_at)=? ORDER BY series, serial, id`, [q.data.date]) as any
  return rows.map((l: any) => ({ id: l.id, ref_no: l.ref_no, type: l.type, type_en: LETTER_TYPES.find(t => t.value === l.type)?.en || l.type, type_ar: LETTER_TYPES.find(t => t.value === l.type)?.ar || l.type, employee_file_no: l.employee_file_no, employee_name: l.employee_name, issued_at: String(l.issued_at) }))
})
