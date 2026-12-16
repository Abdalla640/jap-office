// Mark one notice (id) or all notices as read. Notices are never deleted.
export default defineEventHandler(async (event) => {
  await requireUser(event, 'office')
  const b = await readBody(event)
  if (Number(b?.id) > 0) await db().execute('UPDATE office_notices SET read_at=NOW() WHERE id=? AND read_at IS NULL', [+b.id])
  else if (b?.all) await db().execute('UPDATE office_notices SET read_at=NOW() WHERE read_at IS NULL')
  return { ok: true }
})
