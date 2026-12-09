// Undo a bulk document upload batch: soft-deletes the documents that batch added (they land in the deleted-documents archive). Office only. Audit in the same transaction.
export default defineEventHandler(async (event) => {
  const u = await requireUser(event, 'office')
  const batch = getRouterParam(event, 'batch') ?? ''
  const conn = await db().getConnection()
  try {
    await conn.beginTransaction()
    const [r] = await conn.execute('UPDATE employee_documents SET deleted_at=NOW(), deleted_by=? WHERE batch=? AND deleted_at IS NULL', [u.id, batch]) as any
    await audit(conn, u.id, 'document_bulk_undo', 'employee', batch, `${r.affectedRows} archived`)
    await conn.commit()
    return { ok: true, removed: r.affectedRows }
  } catch (e) { try { await conn.rollback() } catch {} throw e } finally { conn.release() }
})
