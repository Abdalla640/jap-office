export default defineEventHandler(async (event) => {
  await requireUser(event, 'office')
  setHeader(event, 'cache-control', 'private, no-store')
  setHeader(event, 'x-content-type-options', 'nosniff')
  const id = getRouterParam(event, 'id')
  const q = getQuery(event)
  const [[r]] = await db().query('SELECT * FROM hr_documents WHERE id=?', [id]) as any
  if (!r) throw createError({ statusCode: 404 })
  if (q.dl === '1' && r.attachment_content) {
    setHeader(event, 'content-type', 'application/octet-stream')
    setHeader(event, 'content-disposition', `attachment; filename="${r.attachment_name || 'document'}"`)
    return r.attachment_content
  }
  return { doc: { id: r.id, kind: r.kind, to_email: r.to_email, subject: r.subject, body: r.body, attachment_name: r.attachment_name, created_at: r.created_at } }
})
