export default defineEventHandler(async (event) => {
  await requireUser(event)
  const [rows] = await db().query('SELECT id,action,entity_id,label,created_at FROM undo_log WHERE undone=0 ORDER BY id DESC LIMIT 1') as any
  return rows[0] || null
})
