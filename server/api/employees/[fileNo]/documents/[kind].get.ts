// Serve a stored employee document page. DB-stored docs stream from employee_documents.data;
// B2-stored pages (storage='b2') stream from the private bucket through the app.
export default defineEventHandler(async (event) => {
  const u = await requireUser(event)
  const kind = getRouterParam(event, 'kind') ?? ''
  if (!['photo','passport','eid_front','eid_back','residence','insurance','contract','offer','licence','payslip','other'].includes(kind)) throw createError({ statusCode: 404 })
  const q = getQuery(event)
  const archived = String(q.archived || '') === '1'
  if (archived && u.role !== 'office') throw createError({ statusCode: 403 })
  const page = Math.max(1, Number(q.p) || 1)
  const [[d]] = await db().query(`SELECT mime, data, storage, b2_key FROM employee_documents WHERE file_no=? AND kind=? AND page_no=? AND deleted_at IS ${archived ? 'NOT NULL' : 'NULL'} ORDER BY deleted_at DESC, id DESC LIMIT 1`, [getRouterParam(event, 'fileNo') ?? '', kind, page]) as any
  if (!d) throw createError({ statusCode: 404 })
  const ext = d.mime === 'application/pdf' ? 'pdf' : d.mime === 'image/png' ? 'png' : 'jpg'
  setResponseHeader(event, 'content-disposition', `inline; filename="${kind}.${ext}"`)
  setResponseHeader(event, 'x-content-type-options', 'nosniff')
  setResponseHeader(event, 'content-security-policy', 'sandbox')
  const safeMime = ['image/jpeg', 'image/png', 'application/pdf'].includes(d.mime) ? d.mime : 'application/octet-stream'
  setResponseHeader(event, 'cache-control', 'private, max-age=3600')
  if (d.storage === 'b2') {
    const obj = await b2Get(String(d.b2_key || ''))
    if (!obj) throw createError({ statusCode: 502, statusMessage: 'b2_fetch_failed' })
    setResponseHeader(event, 'content-type', safeMime)
    return obj.data
  }
  setResponseHeader(event, 'content-type', safeMime)
  return d.data
})
