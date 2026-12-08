export default defineEventHandler(async (event) => {
  const u = await requireUser(event, 'office')
  const id = Number(getRouterParam(event, 'id'))
  const conn = await db().getConnection()
  try {
    await conn.beginTransaction()
    const [res] = await conn.execute('DELETE FROM letter_templates WHERE id=?', [id]) as any
    if (!res.affectedRows) { await conn.rollback(); throw createError({ statusCode: 404, statusMessage: 'not_found' }) }
    await audit(conn, u.id, 'template_delete', 'template', String(id))
    await conn.commit()
    return { ok: true }
  } catch (e) { try { await conn.rollback() } catch {} throw e } finally { conn.release() }
})
