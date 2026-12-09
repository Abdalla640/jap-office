export default defineEventHandler(async (event) => {
  await requireUser(event)
  const [rows] = await db().query("SELECT v FROM app_settings WHERE k='qr_default'") as any
  const d = rows[0] ? JSON.parse(rows[0].v) : null
  return d && typeof d.w === 'number' ? d : { w: 25, x: 0, y: 0 }
})
