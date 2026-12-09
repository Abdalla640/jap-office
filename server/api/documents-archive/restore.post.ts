// Restore a soft-deleted employee document from the archive. Office only. Audit in the same transaction.
export default defineEventHandler(async (event) => {
  const u = await requireUser(event, 'office')
  const b = await readBody(event)
  const fileNo = String(b?.file_no || '').trim()
  const kind = String(b?.kind || '').trim()
  if (!fileNo || !kind) throw createError({ statusCode: 422, statusMessage: 'file_and_kind_required' })
  const conn = await db().getConnection()
  try {
    await conn.beginTransaction()
    const [r] = await conn.execute('UPDATE employee_documents SET deleted_at=NULL, deleted_by=NULL WHERE file_no=? AND kind=? AND deleted_at IS NOT NULL', [fileNo, kind]) as any
    if (!r.affectedRows) { await conn.rollback(); throw createError({ statusCode: 404, statusMessage: 'not_found' }) }
    await audit(conn, u.id, 'document_restore', 'employee', fileNo, kind)
    await conn.commit()
    return { ok: true, restored: r.affectedRows }
  } catch (e) { try { await conn.rollback() } catch {} throw e } finally { conn.release() }
})
