// Edit an insurance member. Office only. Audit in the same transaction.
import { InsuranceMember } from '../insurance.post'
export default defineEventHandler(async (event) => {
  const u = await requireUser(event, 'office')
  const fileNo = getRouterParam(event, 'fileNo') ?? ''
  const id = Number(getRouterParam(event, 'id') ?? 0)
  const [[m]] = await db().execute('SELECT id FROM insurance_members WHERE id=? AND file_no=?', [id, fileNo]) as any
  if (!m) throw createError({ statusCode: 404 })
  const r = InsuranceMember.safeParse(await readBody(event))
  if (!r.success) throw createError({ statusCode: 422, statusMessage: 'invalid' })
  const b = r.data
  const conn = await db().getConnection()
  try {
    await conn.beginTransaction()
    await conn.execute('UPDATE insurance_members SET name=?, relation=?, category=?, gender=?, dob=?, nationality=?, passport=?, eid=?, job=?, band=?, notes=? WHERE id=?', [b.name, b.relation, b.category, b.gender, b.dob, b.nationality, b.passport, b.eid, b.job, b.band, b.notes, id])
    await audit(conn, u.id, 'insurance_save', 'employee', fileNo, `edit ${b.relation} ${b.name}`)
    await conn.commit()
    return { id }
  } catch (err) { try { await conn.rollback() } catch {} throw err } finally { conn.release() }
})
