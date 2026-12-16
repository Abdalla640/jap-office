// Install one salary-archive original file. Office only, idempotent by sha256:
// re-uploading the same bytes never duplicates and never overwrites the stored copy.
import { createHash } from 'node:crypto'
export default defineEventHandler(async (event) => {
  const u = await requireUser(event, 'office')
  await ensurePayrollArchiveTable()
  const b = await readBody(event)
  const month = String(b?.month || '')
  const channel = String(b?.channel || '').slice(0, 20)
  const status = ['final', 'superseded', 'support'].includes(b?.status) ? b.status : null
  const filename = String(b?.filename || '').slice(0, 255)
  const ext = (filename.split('.').pop() || '').toLowerCase()
  if (!/^\d{4}-\d{2}$/.test(month) || !status || !filename || !ARCHIVE_MIME[ext])
    throw createError({ statusCode: 422, statusMessage: 'invalid' })
  const buf = Buffer.from(String(b?.data || ''), 'base64')
  if (buf.length < 100 || buf.length > 4_000_000)
    throw createError({ statusCode: 422, statusMessage: 'invalid_size' })
  const sha256 = createHash('sha256').update(buf).digest('hex')
  if (b?.sha256 && String(b.sha256).toLowerCase() !== sha256)
    throw createError({ statusCode: 422, statusMessage: 'sha_mismatch' })
  const [[old]] = await db().execute('SELECT id FROM payroll_archive_files WHERE sha256=?', [sha256]) as any
  if (old) return { id: old.id, existed: true, sha256 }
  const [r] = await db().execute(
    'INSERT INTO payroll_archive_files (month,channel,status,filename,mime,size,sha256,email_date,note,data,uploaded_by) VALUES (?,?,?,?,?,?,?,?,?,?,?)',
    [month, channel, status, filename, ARCHIVE_MIME[ext], buf.length, sha256,
     String(b?.email_date || '').slice(0, 80), String(b?.note || '').slice(0, 300), buf, u.id]) as any
  await audit(db(), u.id, 'payroll_archive_install', 'payroll_archive_files', String(r.insertId), `${month} ${channel} ${status} ${filename}`)
  return { id: r.insertId, existed: false, sha256 }
})
