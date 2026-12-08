export default defineEventHandler(async (event) => {
  await requireUser(event)
  const [rows] = await db().query('SELECT id,name_en,name_ar FROM saved_addressees ORDER BY name_en') as any
  return rows
})
