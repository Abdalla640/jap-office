// Restore a cancelled employee back to the active lists (one button; nothing is hard-deleted).
export default defineEventHandler(async (event) => {
  const u = await requireUser(event)
  const fileNo = String(getRouterParam(event, 'fileNo') || '')
  const conn = await db().getConnection()
  try {
    await conn.beginTransaction()
    const [r] = await conn.execute("UPDATE employees SET status='active', cancelled_on=NULL WHERE file_no=? AND status='ended'", [fileNo]) as any
    if (!r.affectedRows) { await conn.rollback(); throw createError({ statusCode: 404, statusMessage: 'not_ended' }) }
    await audit(conn, u.id, 'employee_restore', 'employee', fileNo, '')
    await conn.commit()
    return { ok: true }
  } catch (e) { try { await conn.rollback() } catch {} throw e } finally { conn.release() }
})
