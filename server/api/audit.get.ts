import { z } from 'zod'
const Q = z.object({ q: z.string().max(80).optional(), page: z.coerce.number().int().min(1).default(1) })
export default defineEventHandler(async (event) => {
  await requireUser(event)
  const q = Q.parse(getQuery(event)); const args: any[] = []; let w = ''
  if (q.q) { w = 'WHERE (a.action LIKE ? OR a.entity LIKE ? OR a.entity_id LIKE ? OR a.detail LIKE ? OR u.username LIKE ?)'; const l = `%${q.q}%`; args.push(l, l, l, l, l) }
  const [[t]] = await db().query(`SELECT COUNT(*) c FROM audit_log a LEFT JOIN users u ON u.id=a.user_id ${w}`, args) as any
  const [rows] = await db().query(`SELECT a.id,DATE_FORMAT(a.at,'%Y-%m-%d %H:%i:%s') at,u.username,a.action,a.entity,a.entity_id,a.detail FROM audit_log a LEFT JOIN users u ON u.id=a.user_id ${w} ORDER BY a.id DESC LIMIT 50 OFFSET ?`, [...args, (q.page - 1) * 50]) as any
  return { total: t.c, rows }
})
