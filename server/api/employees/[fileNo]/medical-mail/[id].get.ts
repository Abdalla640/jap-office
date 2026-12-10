export default defineEventHandler(async event => {
  await requireUser(event, 'office')
  const fileNo = getRouterParam(event, 'fileNo') || ''
  const id = getRouterParam(event, 'id') || ''
  if (!/^\d{1,10}$/.test(id)) throw createError({ statusCode: 404 })
  const [[row]] = await db().execute("SELECT attachment FROM employee_mail_intake WHERE id=? AND file_no=? AND category='medical' AND status='filed' LIMIT 1", [id, fileNo]) as any
  if (!row?.attachment) throw createError({ statusCode: 404 })
  setResponseHeaders(event, { 'content-type': 'image/jpeg', 'cache-control': 'private, no-store', 'x-content-type-options': 'nosniff' })
  return row.attachment
})
