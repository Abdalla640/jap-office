// Back to the approved image.
export default defineEventHandler(async (event) => {
  const u = await requireUser(event)
  const kind = getRouterParam(event, 'kind')
  if (kind !== 'top' && kind !== 'foot') throw createError({ statusCode: 404 })
  const conn = await db().getConnection()
  try {
    await conn.beginTransaction()
    await conn.execute('DELETE FROM letterhead_images WHERE kind=?', [kind])
    await audit(conn, u.id, 'letterhead_reset', 'letterhead', kind)
    await conn.commit()
    return { ok: true }
  } catch (e) { try { await conn.rollback() } catch {} throw e } finally { conn.release() }
})
