// Mark or clear "under renewal" (residence/ID being renewed). Office only. Audit in the same transaction.
export default defineEventHandler(async (event) => {
  const u = await requireUser(event, 'office')
  const fileNo = getRouterParam(event, 'fileNo') ?? ''
  const on = !!(await readBody(event))?.under_renewal
  const conn = await db().getConnection()
  try {
    await conn.beginTransaction()
    const [r] = await conn.execute('UPDATE employees SET under_renewal=? WHERE file_no=?', [on ? 1 : 0, fileNo]) as any
    if (!r.affectedRows) throw createError({ statusCode: 404 })
    await audit(conn, u.id, 'renewal_flag', 'employee', fileNo, on ? 'under renewal' : 'cleared')
    await conn.commit()
    return { file_no: fileNo, under_renewal: on }
  } catch (err) { try { await conn.rollback() } catch {} throw err } finally { conn.release() }
})
