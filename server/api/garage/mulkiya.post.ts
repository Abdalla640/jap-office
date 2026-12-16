// Mulkiya copy (نسخة الملكية) per vehicle: office uploads PDF/image (max 5MB),
// stored with the vehicle and shown inside its card. Replacing keeps the vehicle.
const OK = ['application/pdf', 'image/png', 'image/jpeg', 'image/webp']
export default defineEventHandler(async (event) => {
  const u = await requireUser(event, 'office')
  await ensureGarageTables()
  const fd = await readMultipartFormData(event).catch(() => null)
  const id = Number(fd?.find(p => p.name === 'id')?.data?.toString())
  const file = fd?.find(p => p.name === 'file' && p.data?.length)
  const back = fd?.find(p => p.name === 'side')?.data?.toString() === 'back'
  if (!id || !file) throw createError({ statusCode: 400, statusMessage: 'id and file required' })
  if (!OK.includes(file.type || '')) throw createError({ statusCode: 400, statusMessage: 'PDF or image only' })
  if (file.data.length > 5 * 1024 * 1024) throw createError({ statusCode: 400, statusMessage: 'max 5MB' })
  const conn = await db().getConnection()
  try {
    await conn.beginTransaction()
    const [r]: any = await conn.execute(
      back ? 'UPDATE garage_vehicles SET mulkiya_back_mime=?, mulkiya_back_data=?, mulkiya_back_name=? WHERE id=?' : 'UPDATE garage_vehicles SET mulkiya_mime=?, mulkiya_data=?, mulkiya_name=? WHERE id=?',
      [file.type, file.data, String(file.filename || '').slice(0, 255), id])
    if (!r.affectedRows) throw createError({ statusCode: 404, statusMessage: 'vehicle not found' })
    await audit(conn, u.id, 'garage_mulkiya_save', 'garage', String(id), String(file.filename || ''))
    await conn.commit()
    return { ok: true }
  } catch (e) { await conn.rollback(); throw e } finally { conn.release() }
})
