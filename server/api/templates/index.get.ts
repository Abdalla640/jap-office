export default defineEventHandler(async (event) => {
  await requireUser(event)
  const t = String(getQuery(event).type || '')
  const [rows] = await db().query(`SELECT id,name,type,created_at FROM letter_templates ${t ? 'WHERE type=?' : ''} ORDER BY name`, t ? [t] : []) as any
  return rows
})
