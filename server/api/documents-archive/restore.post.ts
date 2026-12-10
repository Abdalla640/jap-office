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
    // Pick the most recently archived version first; 404 before touching anything if none.
    const [[arch]] = await conn.execute('SELECT id FROM employee_documents WHERE file_no=? AND kind=? AND deleted_at IS NOT NULL ORDER BY deleted_at DESC, id DESC LIMIT 1 FOR UPDATE', [fileNo, kind]) as any
    if (!arch) { await conn.rollback(); throw createError({ statusCode: 404, statusMessage: 'not_found' }) }
    // Archive the current live version first, then restore — the strict uq_live_doc key never sees two live rows.
    await conn.execute('UPDATE employee_documents SET deleted_at=NOW(), deleted_by=? WHERE file_no=? AND kind=? AND deleted_at IS NULL', [u.id, fileNo, kind])
    await conn.execute('UPDATE employee_documents SET deleted_at=NULL, deleted_by=NULL WHERE id=?', [arch.id])
    await audit(conn, u.id, 'document_restore', 'employee', fileNo, kind)
    await conn.commit()
    return { ok: true, restored: 1 }
  } catch (e) { try { await conn.rollback() } catch {} throw e } finally { conn.release() }
})
