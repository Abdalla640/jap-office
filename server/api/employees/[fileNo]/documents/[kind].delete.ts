// Delete an employee document image. Office only. The audit row keeps the record of what was deleted (kind, mime, size, who had uploaded it).
export default defineEventHandler(async (event) => {
  const u = await requireUser(event, 'office')
  const fileNo = getRouterParam(event, 'fileNo') ?? ''
  const kind = getRouterParam(event, 'kind') ?? ''
  if (!['photo','passport','eid_front','eid_back','residence','insurance','contract','offer','licence','other'].includes(kind)) throw createError({ statusCode: 404 })
  const conn = await db().getConnection()
  try {
    await conn.beginTransaction()
    const [rows] = await conn.execute('SELECT mime, OCTET_LENGTH(data) sz, uploaded_by FROM employee_documents WHERE file_no=? AND kind=? FOR UPDATE', [fileNo, kind]) as any
    if (!rows[0]) { await conn.rollback(); throw createError({ statusCode: 404, statusMessage: 'not_found' }) }
    await conn.execute('DELETE FROM employee_documents WHERE file_no=? AND kind=?', [fileNo, kind])
    await audit(conn, u.id, 'document_delete', 'employee', fileNo, `${kind} ${rows[0].mime} ${rows[0].sz} bytes`)
    await conn.commit()
    return { ok: true }
  } catch (e) { try { await conn.rollback() } catch {} throw e } finally { conn.release() }
})
