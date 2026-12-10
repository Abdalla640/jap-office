// Upload or replace an employee document image (insurance card etc.). Office and manager. JPEG or PNG, up to 2 MB. Newest wins; the previous version is soft-deleted into the deleted-documents archive (Reports), never hard-deleted (point 5). Audit in the same transaction.
export default defineEventHandler(async (event) => {
  const u = await requireUser(event)
  const fileNo = getRouterParam(event, 'fileNo') ?? ''
  const kind = getRouterParam(event, 'kind') ?? ''
  if (!['photo','passport','eid_front','eid_back','residence','insurance','contract','offer','licence','other'].includes(kind)) throw createError({ statusCode: 404 })
  const [[emp]] = await db().execute('SELECT file_no FROM employees WHERE file_no=?', [fileNo]) as any
  if (!emp) throw createError({ statusCode: 404 })
  const b = await readBody(event)
  const m = /^data:(image\/(?:jpeg|png));base64,([A-Za-z0-9+/=]+)$/.exec(String(b?.data || ''))
  if (!m) throw createError({ statusCode: 422, statusMessage: 'invalid_image' })
  const buf = Buffer.from(m[2]!, 'base64')
  const okMagic = m[1] === 'image/png' ? buf.subarray(0, 4).toString('hex') === '89504e47' : buf.subarray(0, 2).toString('hex') === 'ffd8'
  if (!okMagic || buf.length > 2_000_000 || buf.length < 100) throw createError({ statusCode: 422, statusMessage: 'invalid_image' })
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
