import { z } from 'zod'
const Q = z.object({ file_no: z.string().min(1).max(20), ltype: z.string().max(12), start: z.string().regex(/^\d{4}-\d{2}-\d{2}$/), end: z.string().regex(/^\d{4}-\d{2}-\d{2}$/) })
export default defineEventHandler(async (event) => {
  await requireUser(event)
  const q = Q.safeParse(getQuery(event)); if (!q.success) throw createError({ statusCode: 422, statusMessage: 'invalid' })
  if (q.data.end < q.data.start) throw createError({ statusCode: 422, statusMessage: 'dates_order' })
  return await leaveCheck(db(), q.data.file_no, q.data.ltype, q.data.start, q.data.end)
})
