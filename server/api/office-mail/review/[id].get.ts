// Preview one review-queue attachment (office only, streamed privately).
export default defineEventHandler(async (event) => {
  await requireUser(event, 'office')
  const id = Number(getRouterParam(event, 'id'))
  if (!Number.isInteger(id) || id <= 0) throw createError({ statusCode: 404 })
  const [[a]] = await db().query(
    `SELECT storage_key, mime FROM office_mail_attachments WHERE id=? AND status IN ('review','quarantine')`,
    [id]) as any
  if (!a?.storage_key) throw createError({ statusCode: 404 })
  const obj = await privateFileGet(String(a.storage_key))
  if (!obj) throw createError({ statusCode: 502, statusMessage: 'attachment_fetch_failed' })
  setResponseHeader(event, 'content-type', a.mime || obj.mime)
  setResponseHeader(event, 'cache-control', 'private, no-store')
  return obj.data
})
