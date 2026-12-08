export default defineEventHandler(async (event) => {
  await requireUser(event)
  const [rows] = await db().query('SELECT id,username,role,active,created_at FROM users ORDER BY id') as any
  return rows
})
