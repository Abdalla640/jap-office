// Bulk employee-document archive upload. Office only. Files are named <fileNo>_<kind>.<jpg|jpeg|png|pdf> (kind optional, defaults to 'other'; PDF is rejected for kind 'photo', which must stay an image). Each file up to 2 MB, same as the single-document upload.
// dry_run: true returns the match report (ok / duplicate / no_employee / bad file) without writing. Apply SKIPS files whose file_no+kind already has an active document (duplicates are never overwritten; point 5 + 7), writes the rest tagged with a batch id; the batch can be undone via DELETE /api/documents-bulk/<batch>.
import { randomUUID } from 'node:crypto'
const KINDS = ['photo', 'passport', 'eid_front', 'eid_back', 'residence', 'insurance', 'contract', 'offer', 'licence', 'payslip', 'other']
export default defineEventHandler(async (event) => {
  const u = await requireUser(event, 'office')
  const b = await readBody(event)
  const files: any[] = Array.isArray(b?.files) ? b.files.slice(0, 200) : []
  if (files.reduce((s, f) => s + String(f?.data || '').length, 0) > 80_000_000) throw createError({ statusCode: 413, statusMessage: 'batch_too_large' })
  if (!files.length) throw createError({ statusCode: 422, statusMessage: 'invalid' })
  const ok: any[] = [], bad: any[] = [], seen = new Set<string>()
  for (const f of files) {
    const name = String(f?.name || '')
    const m = /^([A-Za-z0-9]{1,20})(?:_([a-z_]+))?\.(jpe?g|png|pdf)$/i.exec(name)
    const m2 = /^data:(image\/(?:jpeg|png)|application\/pdf);base64,([A-Za-z0-9+/=]+)$/.exec(String(f?.data || ''))
    const extMime = !m ? '' : /^jpe?g$/i.test(m[3]!) ? 'image/jpeg' : m[3]!.toLowerCase() === 'png' ? 'image/png' : 'application/pdf'
    if (!m || !m2 || extMime !== m2[1]) { bad.push({ name, reason: 'name_or_file' }); continue }
    const kind = String(m[2] || 'other').toLowerCase()
    if (!KINDS.includes(kind)) { bad.push({ name, reason: 'unknown_kind' }); continue }
    if (m2[2]!.length > 2_800_000) { bad.push({ name, reason: 'invalid_file' }); continue }
    if (m2[1] === 'application/pdf' && kind === 'photo') { bad.push({ name, reason: 'pdf_photo' }); continue }
    const buf = Buffer.from(m2[2]!, 'base64')
    const magic = m2[1] === 'image/png' ? buf.subarray(0, 4).toString('hex') === '89504e47'
      : m2[1] === 'image/jpeg' ? buf.subarray(0, 2).toString('hex') === 'ffd8'
      : buf.subarray(0, 5).toString('latin1') === '%PDF-' && buf.subarray(-2048).includes('%%EOF')
    if (!magic || buf.length > 2_000_000 || buf.length < 100) { bad.push({ name, reason: 'invalid_file' }); continue }
    const [[emp]] = await db().execute('SELECT file_no FROM employees WHERE file_no=?', [m[1]]) as any
    if (!emp) { bad.push({ name, reason: 'no_employee' }); continue }
    const [[dupe]] = await db().execute('SELECT id FROM employee_documents WHERE file_no=? AND kind=? AND deleted_at IS NULL LIMIT 1', [m[1], kind]) as any
    if (dupe || seen.has(`${m[1]}|${kind}`)) { bad.push({ name, file_no: m[1], kind, reason: 'duplicate' }); continue }
    seen.add(`${m[1]}|${kind}`)
    ok.push({ file_no: m[1], kind, mime: m2[1], buf, name })
  }
  const dupes = bad.filter(x => x.reason === 'duplicate').length
  if (b?.dry_run) return { matched: ok.length, skipped: bad.length, duplicates: dupes, bad: bad.slice(0, 50), sample: ok.slice(0, 10).map(o => ({ file_no: o.file_no, kind: o.kind, name: o.name })) }
  const batch = randomUUID().slice(0, 12)
  const conn = await db().getConnection()
  try {
    await conn.beginTransaction()
    for (const o of ok) await conn.execute('INSERT INTO employee_documents (file_no,kind,page_no,storage,b2_key,mime,data,uploaded_by,batch) VALUES (?,?,1,\'db\',NULL,?,?,?,?)', [o.file_no, o.kind, o.mime, o.buf, u.id, batch])
    await audit(conn, u.id, 'document_bulk', 'employee', batch, `${ok.length} uploaded, ${bad.length} skipped (${dupes} duplicates)`)
    await conn.commit()
    return { batch, matched: ok.length, skipped: bad.length, duplicates: dupes, bad: bad.slice(0, 50) }
  } catch (e) { try { await conn.rollback() } catch {} throw e } finally { conn.release() }
})
