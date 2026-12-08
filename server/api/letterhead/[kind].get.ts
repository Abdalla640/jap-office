import { readFileSync } from 'node:fs'
import { join } from 'node:path'
export default defineEventHandler(async (event) => {
  await requireUser(event)
  const kind = getRouterParam(event, 'kind')
  if (kind !== 'top' && kind !== 'foot') throw createError({ statusCode: 404 })
  const [rows] = await db().execute('SELECT mime,data FROM letterhead_images WHERE kind=?', [kind]) as any
  setHeader(event, 'Cache-Control', 'no-cache')
  if (rows[0]) { setHeader(event, 'Content-Type', rows[0].mime); return Buffer.from(rows[0].data) }
  const f = `lh-${kind}.jpg`
  for (const d of [process.env.JAP_PUBLIC_DIR || join(process.cwd(), 'public'), join(process.cwd(), '.output/public')]) { try { const b = readFileSync(join(d, f)); setHeader(event, 'Content-Type', 'image/jpeg'); return b } catch {} }
  throw createError({ statusCode: 404 })
})
