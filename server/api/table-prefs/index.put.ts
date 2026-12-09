import { z } from 'zod'
const Body = z.object({ key: z.string().regex(/^[a-z0-9_-]{1,40}$/), prefs: z.object({ order: z.array(z.string().max(30)).max(30).optional(), hidden: z.array(z.string().max(30)).max(30).optional(), widths: z.record(z.string().max(30), z.number().int().min(30).max(1200)).optional() }) })
export default defineEventHandler(async (event) => {
  const u = await requireUser(event)
  const b = Body.safeParse(await readBody(event)); if (!b.success) throw createError({ statusCode: 422, statusMessage: 'invalid' })
  await db().execute('INSERT INTO user_table_prefs (user_id, table_key, prefs) VALUES (?,?,?) ON DUPLICATE KEY UPDATE prefs=VALUES(prefs)', [u.id, b.data.key, JSON.stringify(b.data.prefs)])
  return { ok: true }
})
