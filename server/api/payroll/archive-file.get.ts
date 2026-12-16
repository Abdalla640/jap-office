// Download one salary-archive original file by id. Office and manager only.
export default defineEventHandler(async (event) => {
  await requireUser(event)
  await ensurePayrollArchiveTable()
  const id = Number(getQuery(event).id || 0)
  if (!id) throw createError({ statusCode: 422, statusMessage: 'invalid' })
  const [[f]] = await db().execute('SELECT filename,mime,data FROM payroll_archive_files WHERE id=?', [id]) as any
  if (!f) throw createError({ statusCode: 404 })
  setHeader(event, 'Content-Type', f.mime || 'application/octet-stream')
  setHeader(event, 'Content-Disposition', `attachment; filename*=UTF-8''${encodeURIComponent(f.filename)}`)
  return f.data
})
