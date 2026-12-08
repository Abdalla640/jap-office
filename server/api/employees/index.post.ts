import { EmployeeInput } from '../../../shared/employee'
export default defineEventHandler(async (event) => {
  const u = await requireUser(event, 'office')
  const r = EmployeeInput.safeParse(await readBody(event))
  if (!r.success) throw createError({ statusCode: 422, statusMessage: 'invalid', data: r.error.flatten().fieldErrors })
  const e = r.data
  const conn = await db().getConnection()
  try {
    await conn.beginTransaction()
    const [dup] = await conn.execute('SELECT 1 FROM employees WHERE file_no=?', [e.file_no]) as any
    if (dup.length) { await conn.rollback(); throw createError({ statusCode: 409, statusMessage: 'file_no_exists' }) }
    await conn.execute(`INSERT INTO employees (file_no,name_en,name_ar,nationality,gender,job_title,job_title_ar,work_place_ar,work_place_en,passport_no,passport_expiry,emirates_id_expiry,visa_expiry,date_of_birth,join_date,basic_salary,total_salary,status) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`,
      [e.file_no, e.name_en, e.name_ar, e.nationality, e.gender, e.job_title, e.job_title_ar, e.work_place_ar, e.work_place_en, e.passport_no, e.passport_expiry, e.emirates_id_expiry, e.visa_expiry, e.date_of_birth, e.join_date, e.basic_salary, e.total_salary, e.status])
    await audit(conn, u.id, 'employee_create', 'employee', e.file_no, e.name_en)
    await conn.commit()
    return { file_no: e.file_no }
  } catch (err) { try { await conn.rollback() } catch {} throw err } finally { conn.release() }
})
