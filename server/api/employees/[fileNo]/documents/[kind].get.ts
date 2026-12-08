// Serve the newest stored image of an employee document.
export default defineEventHandler(async (event) => {
  await requireUser(event)
  const kind = getRouterParam(event, 'kind') ?? ''
  if (!['photo','passport','eid_front','eid_back','residence','insurance','contract','offer','licence','other'].includes(kind)) throw createError({ statusCode: 404 })
  const [[d]] = await db().query('SELECT mime, data FROM employee_documents WHERE file_no=? AND kind=?', [getRouterParam(event, 'fileNo') ?? '', kind]) as any
  if (!d) throw createError({ statusCode: 404 })
  setResponseHeader(event, 'content-type', d.mime)
  setResponseHeader(event, 'cache-control', 'private, max-age=3600')
  return d.data
})
