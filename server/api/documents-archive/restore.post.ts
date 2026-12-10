// Restore a soft-deleted employee document from the archive. Office only. Restores the most recently archived version; any currently active version is archived first so there is never a duplicate active row and nothing is lost. Audit in the same transaction.
export default defineEventHandler(async (event) => {
  const u = await requireUser(event, 'office')
  const b = await readBody(event)
  const fileNo = String(b?.file_no || '').trim()
  const kind = String(b?.kind || '').trim()
  if (!fileNo || !kind) throw createError({ statusCode: 422, statusMessage: 'file_and_kind_required' })
  const conn = await db().getConnection()
  try {
    await conn.beginTransaction()
    const [r] = await conn.execute('UPDATE employee_documents SET deleted_at=NULL, deleted_by=NULL WHERE file_no=? AND kind=? AND deleted_at = (SELECT mx FROM (SELECT MAX(deleted_at) mx FROM employee_documents WHERE file_no=? AND kind=? AND deleted_at IS NOT NULL) t)', [fileNo, kind, fileNo, kind]) as any
    if (!r.affectedRows) { await conn.rollback(); throw createError({ statusCode: 404, statusMessage: 'not_found' }) }
    await conn.execute('UPDATE employee_documents SET deleted_at=NOW(), deleted_by=? WHERE file_no=? AND kind=? AND deleted_at IS NULL AND id NOT IN (SELECT id2 FROM (SELECT MAX(id) id2 FROM employee_documents WHERE file_no=? AND kind=? AND deleted_at IS NULL) t2)',
      [u.id, fileNo, kind, fileNo, kind])
    await audit(conn, u.id, 'document_restore', 'employee', fileNo, kind)
    await conn.commit()
    return { ok: true, restored: r.affectedRows }
  } catch (e) { try { await conn.rollback() } catch {} throw e } finally { conn.release() }
})
