// Replace the top or footer image (Settings; office and manager). JPEG or PNG, up to 2 MB. Audit entry in the same transaction.
export default defineEventHandler(async (event) => {
  const u = await requireUser(event)
  const kind = getRouterParam(event, 'kind')
  if (kind !== 'top' && kind !== 'foot') throw createError({ statusCode: 404 })
  const b = await readBody(event)
  const m = /^data:(image\/(?:jpeg|png));base64,([A-Za-z0-9+/=]+)$/.exec(String(b?.data || ''))
  if (!m) throw createError({ statusCode: 422, statusMessage: 'invalid_image' })
  const buf = Buffer.from(m[2]!, 'base64')
  const okMagic = m[1] === 'image/png' ? buf.subarray(0, 4).toString('hex') === '89504e47' : buf.subarray(0, 2).toString('hex') === 'ffd8'
  if (!okMagic || buf.length > 2_000_000 || buf.length < 500) throw createError({ statusCode: 422, statusMessage: 'invalid_image' })
  const conn = await db().getConnection()
  try {
    await conn.beginTransaction()
    await conn.execute('REPLACE INTO letterhead_images (kind,mime,data,updated_by) VALUES (?,?,?,?)', [kind as string, m[1]!, buf, u.id])
    await audit(conn, u.id, 'letterhead_save', 'letterhead', kind, `${m[1]} ${buf.length} bytes`)
    await conn.commit()
    return { ok: true }
  } catch (e) { try { await conn.rollback() } catch {} throw e } finally { conn.release() }
})
