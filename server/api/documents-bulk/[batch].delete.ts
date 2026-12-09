// Undo a bulk document upload batch: removes the documents that batch added. Office only. Audit in the same transaction.
export default defineEventHandler(async (event) => {
  const u = await requireUser(event, 'office')
  const batch = getRouterParam(event, 'batch') ?? ''
  const conn = await db().getConnection()
  try {
    await conn.beginTransaction()
    const [r] = await conn.execute('DELETE FROM employee_documents WHERE batch=?', [batch]) as any
    await audit(conn, u.id, 'document_bulk_undo', 'employee', batch, `${r.affectedRows} removed`)
    await conn.commit()
    return { ok: true, removed: r.affectedRows }
  } catch (e) { try { await conn.rollback() } catch {} throw e } finally { conn.release() }
})
