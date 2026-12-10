// Add an insurance member (employee or dependent) to an employee's insurance record. Office only. Audit in the same transaction.
import { z } from 'zod'
export const InsuranceMember = z.object({
  name: z.string().trim().min(1).max(200),
  relation: z.string().trim().max(80).nullish().transform(v => v || ''),
  category: z.string().trim().max(40).nullish().transform(v => v || ''),
  gender: z.enum(['m', 'f', '']).nullish().transform(v => v || null),
  dob: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).nullish().transform(v => v || null),
  nationality: z.string().trim().max(80).nullish().transform(v => v || ''),
  passport: z.string().trim().max(40).nullish().transform(v => v || ''),
  eid: z.string().trim().max(40).nullish().transform(v => v || ''),
  job: z.string().trim().max(120).nullish().transform(v => v || ''),
  band: z.string().trim().max(40).nullish().transform(v => v || ''),
  notes: z.string().trim().max(400).nullish().transform(v => v || '')
})
export default defineEventHandler(async (event) => {
  await requireUser(event, 'office')
  // Adding insurance members is disabled (his Dec 10 decision: no "add member" — edit/delete of existing members stay).
  throw createError({ statusCode: 403, statusMessage: 'insurance_add_disabled' })
  /* eslint-disable no-unreachable */
  const u = await requireUser(event, 'office')
  const fileNo = getRouterParam(event, 'fileNo') ?? ''
  const [[emp]] = await db().execute('SELECT file_no FROM employees WHERE file_no=?', [fileNo]) as any
  if (!emp) throw createError({ statusCode: 404 })
  const r = InsuranceMember.safeParse(await readBody(event))
  if (!r.success) throw createError({ statusCode: 422, statusMessage: 'invalid' })
  const b = r.data
  const conn = await db().getConnection()
  try {
    await conn.beginTransaction()
    const [res] = await conn.execute('INSERT INTO insurance_members (file_no,name,relation,category,gender,dob,nationality,passport,eid,job,band,notes) VALUES (?,?,?,?,?,?,?,?,?,?,?,?)', [fileNo, b.name, b.relation, b.category, b.gender, b.dob, b.nationality, b.passport, b.eid, b.job, b.band, b.notes]) as any
    await audit(conn, u.id, 'insurance_save', 'employee', fileNo, `add ${b.relation} ${b.name}`)
    await conn.commit()
    return { id: res.insertId }
  } catch (err) { try { await conn.rollback() } catch {} throw err } finally { conn.release() }
})
