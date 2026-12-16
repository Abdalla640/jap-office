// Upload or replace an employee document (insurance card etc.). Office and manager. JPEG, PNG or PDF, up to 2 MB; the personal photo stays image-only (it is rendered as an <img> and embedded in the work card). Stored in employee_documents.data (MEDIUMBLOB, mime VARCHAR(20) fits 'application/pdf'); the viewer already renders PDFs in an iframe. Newest wins; the previous version is soft-deleted into the deleted-documents archive (Reports), never hard-deleted (point 5). Audit in the same transaction.
export default defineEventHandler(async (event) => {
  const u = await requireUser(event)
  const fileNo = getRouterParam(event, 'fileNo') ?? ''
  const kind = getRouterParam(event, 'kind') ?? ''
  if (!['photo','passport','eid_front','eid_back','residence','insurance','contract','offer','licence','payslip','other'].includes(kind)) throw createError({ statusCode: 404 })
  const [[emp]] = await db().execute('SELECT file_no FROM employees WHERE file_no=?', [fileNo]) as any
  if (!emp) throw createError({ statusCode: 404 })
  const b = await readBody(event)
  const m = /^data:(image\/(?:jpeg|png)|application\/pdf);base64,([A-Za-z0-9+/=]+)$/.exec(String(b?.data || ''))
  if (!m || (m[1] === 'application/pdf' && kind === 'photo')) throw createError({ statusCode: 422, statusMessage: 'invalid_file' })
  if (m[2]!.length > 2_800_000) throw createError({ statusCode: 413, statusMessage: 'file_too_large' })
  const buf = Buffer.from(m[2]!, 'base64')
  if (buf.length > 2_000_000) throw createError({ statusCode: 413, statusMessage: 'file_too_large' })
  const okMagic = m[1] === 'image/png' ? buf.subarray(0, 4).toString('hex') === '89504e47'
    : m[1] === 'image/jpeg' ? buf.subarray(0, 2).toString('hex') === 'ffd8'
    : buf.subarray(0, 5).toString('latin1') === '%PDF-' && buf.subarray(-2048).includes('%%EOF')
  if (!okMagic || buf.length < 100) throw createError({ statusCode: 422, statusMessage: 'invalid_file' })
  const conn = await db().getConnection()
  try {
    await conn.beginTransaction()
    // Never hard-delete: archive the current version, then insert the new one (point 5)
    await conn.execute('UPDATE employee_documents SET deleted_at=NOW(), deleted_by=? WHERE file_no=? AND kind=? AND deleted_at IS NULL', [u.id, fileNo, kind])
    await conn.execute("INSERT INTO employee_documents (file_no,kind,page_no,storage,b2_key,mime,data,uploaded_by) VALUES (?,?,1,'db',NULL,?,?,?)", [fileNo, kind, m[1]!, buf, u.id])
    await audit(conn, u.id, 'document_save', 'employee', fileNo, `${kind} ${m[1]} ${buf.length} bytes, previous archived`)
    await conn.commit()
    return { ok: true }
  } catch (e) { try { await conn.rollback() } catch {} throw e } finally { conn.release() }
})
