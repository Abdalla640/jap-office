export default defineEventHandler(async (event) => {
  const u = await requireUser(event)
  const id = Number(getRouterParam(event, 'id'))
  const conn = await db().getConnection()
  try {
    await conn.beginTransaction()
    const [[row]] = await conn.execute('SELECT name_en,name_ar FROM saved_addressees WHERE id=?', [id]) as any
    const [res] = await conn.execute('DELETE FROM saved_addressees WHERE id=?', [id]) as any
    if (!res.affectedRows) { await conn.rollback(); throw createError({ statusCode: 404, statusMessage: 'not_found' }) }
    await conn.execute('INSERT INTO undo_log (user_id,action,entity_id,label,before_json) VALUES (?,?,?,?,?)', [u.id, 'addressee_delete', String(id), row.name_en, JSON.stringify(row)])
    await audit(conn, u.id, 'addressee_delete', 'addressee', String(id))
    await conn.commit()
    return { ok: true }
  } catch (e) { try { await conn.rollback() } catch {} throw e } finally { conn.release() }
})
