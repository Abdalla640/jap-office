import { parseEmployees } from '../../../shared/importCsv'
// Applies the import in ONE transaction: new file numbers only, existing employees untouched, gender left empty. Audit entry in the same transaction.
export default defineEventHandler(async (event) => {
  const u = await requireUser(event)
  const b = await readBody(event); if (typeof b?.csv !== 'string' || b.csv.length > 5_000_000) throw createError({ statusCode: 422, statusMessage: 'invalid' })
  const p = parseEmployees(b.csv)
  if (!p.rows.length) throw createError({ statusCode: 422, statusMessage: 'no_rows' })
  const conn = await db().getConnection()
  try {
    await conn.beginTransaction()
    let n = 0, skipped = 0
    for (const r of p.rows) {
      const [res] = await conn.execute('INSERT IGNORE INTO employees (file_no,name_en,name_ar,nationality,job_title,job_title_ar,passport_no,passport_expiry,emirates_id_expiry,visa_expiry,date_of_birth,join_date,basic_salary,total_salary,status,is_test,cancelled_on) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)',
        [r.file_no, r.name_en, r.name_ar, r.nationality, r.job_title, r.job_title_ar, r.passport_no, r.passport_expiry, r.emirates_id_expiry, r.visa_expiry, r.date_of_birth, r.join_date, r.basic_salary, r.total_salary, r.status, r.is_test, r.cancelled_on]) as any
      if (res.affectedRows) n++; else skipped++
    }
    await audit(conn, u.id, 'import', 'employee', null, `csv: imported ${n}, skipped existing ${skipped}`)
    await conn.commit()
    return { imported: n, skipped }
  } catch (e) { try { await conn.rollback() } catch {} throw e } finally { conn.release() }
})
