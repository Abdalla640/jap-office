// Save an employee's bank details (IBAN / swift / salary card). Office only. Newest wins. Audit in the same transaction.
import { z } from 'zod'
const Body = z.object({
  iban: z.string().trim().max(40).nullish().transform(v => v || null),
  swift: z.string().trim().max(20).nullish().transform(v => v || null),
  payroll_card: z.string().trim().max(40).nullish().transform(v => v || null)
})
export default defineEventHandler(async (event) => {
  const u = await requireUser(event, 'office')
  const fileNo = getRouterParam(event, 'fileNo') ?? ''
  const [[emp]] = await db().execute('SELECT file_no FROM employees WHERE file_no=?', [fileNo]) as any
  if (!emp) throw createError({ statusCode: 404 })
  const r = Body.safeParse(await readBody(event))
  if (!r.success) throw createError({ statusCode: 422, statusMessage: 'invalid' })
  const b = r.data
  const conn = await db().getConnection()
  try {
    await conn.beginTransaction()
    await conn.execute('INSERT INTO employee_bank (file_no,iban,swift,payroll_card,source_month) VALUES (?,?,?,?,?) ON DUPLICATE KEY UPDATE iban=VALUES(iban), swift=VALUES(swift), payroll_card=VALUES(payroll_card)', [fileNo, b.iban, b.swift, b.payroll_card, 'manual'])
    await audit(conn, u.id, 'bank_update', 'employee', fileNo, `iban=${b.iban ? 'set' : '-'} swift=${b.swift ? 'set' : '-'} card=${b.payroll_card ? 'set' : '-'}`)
    await conn.commit()
    return { file_no: fileNo }
  } catch (err) { try { await conn.rollback() } catch {} throw err } finally { conn.release() }
})
