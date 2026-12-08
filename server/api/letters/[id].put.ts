import { z } from 'zod'
import { FONT_FAMILIES, FONT_MIN, FONT_MAX, sameFont } from '../../../shared/fonts'
const Body = z.object({ body_html: z.string().min(1).max(200000), body_dir: z.enum(['rtl', 'ltr']), fit: z.number().int().min(0).max(2).optional(), pages: z.union([z.literal(1), z.literal(2)]).optional(), font: z.object({ size: z.number().min(FONT_MIN).max(FONT_MAX), family: z.enum(FONT_FAMILIES as [string, ...string[]]).nullable() }).optional(), qr: z.object({ w: z.number().min(10).max(80), x: z.number().min(-100).max(100), y: z.number().min(-100).max(100) }).nullable().optional() })
export default defineEventHandler(async (event) => {
  const u = await requireUser(event, 'office')
  const r = Body.safeParse(await readBody(event))
  if (!r.success) throw createError({ statusCode: 422, statusMessage: 'invalid' })
  const id = Number(getRouterParam(event, 'id'))
  const conn = await db().getConnection()
  try {
    await conn.beginTransaction()
    const [rows] = await conn.execute('SELECT status,approval,type,body_html,detail FROM letters WHERE id=? FOR UPDATE', [id]) as any
    if (!rows[0]) { await conn.rollback(); throw createError({ statusCode: 404, statusMessage: 'not_found' }) }
    if (['submitted', 'rejected', 'cancelled'].includes(rows[0].approval)) { await conn.rollback(); throw createError({ statusCode: 409, statusMessage: 'locked' }) }
    if (rows[0].status !== 'draft') { await conn.rollback(); throw createError({ statusCode: 409, statusMessage: 'not_draft' }) }
    const det = typeof rows[0].detail === 'string' ? JSON.parse(rows[0].detail || '{}') : (rows[0].detail || {})
    const qrChanged = r.data.qr !== undefined && JSON.stringify(det.qr ?? null) !== JSON.stringify(r.data.qr)
    const fitChanged = (r.data.fit !== undefined && (det.fit ?? 0) !== r.data.fit) || (r.data.pages !== undefined && (det.pages ?? 1) !== r.data.pages)
    if (r.data.font) {
      const [[cur]] = await conn.query('SELECT font_size, font_family FROM type_styles WHERE type=?', [rows[0].type]) as any
      const def = { size: cur ? Number(cur.font_size) : 14.5, family: cur ? cur.font_family : null }
      if (!sameFont(r.data.font, def)) {
        await conn.execute('INSERT INTO type_styles (type,font_size,font_family,updated_by) VALUES (?,?,?,?) ON DUPLICATE KEY UPDATE font_size=VALUES(font_size), font_family=VALUES(font_family), updated_by=VALUES(updated_by)', [rows[0].type, r.data.font.size, r.data.font.family, u.id])
        await audit(conn, u.id, 'font_default', 'type_style', rows[0].type, `${r.data.font.size}px ${r.data.font.family || 'default family'}`)
      }
      det.font = r.data.font
    }
    if (r.data.fit !== undefined) det.fit = r.data.fit
    if (r.data.pages !== undefined) det.pages = r.data.pages
    if (r.data.qr !== undefined || fitChanged || r.data.font) { if (r.data.qr !== undefined) det.qr = r.data.qr; await conn.execute('UPDATE letters SET detail=? WHERE id=?', [JSON.stringify(det), id]) }
    const changed = rows[0].body_html !== r.data.body_html || qrChanged
    await conn.execute('UPDATE letters SET body_html=?, body_dir=?, edited_manually=IF(?,1,edited_manually) WHERE id=?', [r.data.body_html, r.data.body_dir, changed ? 1 : 0, id])
    if (changed) await audit(conn, u.id, 'letter_edit', 'letter', String(id), 'body edited' + (qrChanged ? ' (qr position)' : ''))
    await conn.commit()
    return { ok: true, changed }
  } catch (e) { try { await conn.rollback() } catch {} throw e } finally { conn.release() }
})
