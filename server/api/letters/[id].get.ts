export default defineEventHandler(async (event) => {
  await requireUser(event)
  const [rows] = await db().execute(`SELECT ${LETTER_COLS} FROM letters WHERE id=?`, [Number(getRouterParam(event, 'id'))]) as any
  const l = rows[0]
  if (!l) throw createError({ statusCode: 404, statusMessage: 'not_found' })
  const qr = l.ref_no ? await qrFor(event, l.ref_no) : null
  const [[sd]] = await db().query('SELECT font_size, font_family FROM type_styles WHERE type=?', [l.type]) as any
  // Signature image leaves the server only once the manager has approved.
  const signed = l.status !== 'draft' && await managerApproved(l.id)
  return { ...l, qr, manager_approved: signed, manager_signature: signed ? MANAGER_SIGNATURE : null, font_default: sd ? { size: Number(sd.font_size), family: sd.font_family } : null }
})
