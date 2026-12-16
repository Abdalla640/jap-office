// Serve one vehicle's mulkiya copy to logged-in office/manager only.
export default defineEventHandler(async (event) => {
  await requireUser(event)
  await ensureGarageTables()
  const id = Number(getQuery(event).id)
  if (!id) throw createError({ statusCode: 400, statusMessage: 'id required' })
  const [rows] = await db().execute(
    getQuery(event).side === 'back' ? 'SELECT mulkiya_back_mime mulkiya_mime, mulkiya_back_data mulkiya_data, mulkiya_back_name mulkiya_name FROM garage_vehicles WHERE id=?' : 'SELECT mulkiya_mime, mulkiya_data, mulkiya_name FROM garage_vehicles WHERE id=?', [id]) as any
  const r = rows[0]
  if (!r?.mulkiya_data) throw createError({ statusCode: 404, statusMessage: 'no mulkiya copy' })
  setHeader(event, 'content-type', r.mulkiya_mime || 'application/octet-stream')
  setHeader(event, 'content-security-policy', "sandbox")
  setHeader(event, 'x-content-type-options', 'nosniff')
  setHeader(event, 'cache-control', 'private, no-store, max-age=0, must-revalidate')
  return r.mulkiya_data
})
