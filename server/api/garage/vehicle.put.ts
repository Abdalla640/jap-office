// Office edits on one vehicle: user name (اسم المستخدم) — agreed with Abdullah
// later, editable now — without touching the Darb copy fields.
export default defineEventHandler(async (event) => {
  const u = await requireUser(event, 'office')
  await ensureGarageTables()
  const b: any = await readBody(event)
  const id = Number(b?.id)
  if (!id) throw createError({ statusCode: 400, statusMessage: 'id required' })
  const conn = await db().getConnection()
  try {
    await conn.beginTransaction()
    const fuel = b.has_fuel === true || b.has_fuel === 1 ? 1 : b.has_fuel === false || b.has_fuel === 0 ? 0 : null
    const [r]: any = await conn.execute('UPDATE garage_vehicles SET user_name=?, has_fuel=? WHERE id=?',
      [String(b.user_name ?? '').trim().slice(0, 200), fuel, id])
    if (!r.affectedRows && !(await conn.execute('SELECT 1 FROM garage_vehicles WHERE id=?', [id]) as any)[0].length)
      throw createError({ statusCode: 404, statusMessage: 'vehicle not found' })
    await audit(conn, u.id, 'garage_vehicle_edit', 'garage', String(id), 'user_name/fuel')
    await conn.commit()
    return { ok: true }
  } catch (e) { await conn.rollback(); throw e } finally { conn.release() }
})
