// Delete an insurance member. Office only. Audit in the same transaction.
export default defineEventHandler(async (event) => {
  const u = await requireUser(event, 'office')
  const fileNo = getRouterParam(event, 'fileNo') ?? ''
  const id = Number(getRouterParam(event, 'id') ?? 0)
  const [[m]] = await db().execute('SELECT name, relation FROM insurance_members WHERE id=? AND file_no=?', [id, fileNo]) as any
  if (!m) throw createError({ statusCode: 404 })
  const conn = await db().getConnection()
  try {
    await conn.beginTransaction()
    await conn.execute('DELETE FROM insurance_members WHERE id=?', [id])
    await audit(conn, u.id, 'insurance_delete', 'employee', fileNo, `delete ${m.relation} ${m.name}`)
    await conn.commit()
    return { id }
  } catch (err) { try { await conn.rollback() } catch {} throw err } finally { conn.release() }
})
