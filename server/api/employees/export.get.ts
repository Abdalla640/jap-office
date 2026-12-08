// One-click Excel export of all employees with full, latest data (Nov 29 request). Office and manager. Audit logged.
import ExcelJS from 'exceljs'
export default defineEventHandler(async (event) => {
  const u = await requireUser(event)
  const [rows] = await db().query(`SELECT file_no,name_en,name_ar,nationality,gender,job_title,job_title_ar,work_place_ar,work_place_en,passport_no,passport_expiry,emirates_id_expiry,visa_expiry,date_of_birth,join_date,basic_salary,total_salary,status,cancelled_on FROM employees ORDER BY CAST(file_no AS UNSIGNED), file_no`) as any
  const wb = new ExcelJS.Workbook()
  const ws = wb.addWorksheet('Employees')
  ws.columns = [
    { header: 'File no.', key: 'file_no', width: 12 }, { header: 'Name (English)', key: 'name_en', width: 32 }, { header: 'Name (Arabic)', key: 'name_ar', width: 32 },
    { header: 'Nationality', key: 'nationality', width: 16 }, { header: 'Gender', key: 'gender', width: 9 },
    { header: 'Job title', key: 'job_title', width: 22 }, { header: 'Job title (Arabic)', key: 'job_title_ar', width: 22 },
    { header: 'Workplace (Arabic)', key: 'work_place_ar', width: 20 }, { header: 'Workplace (English)', key: 'work_place_en', width: 20 },
    { header: 'Passport no.', key: 'passport_no', width: 16 }, { header: 'Passport expiry', key: 'passport_expiry', width: 15 },
    { header: 'Emirates ID expiry', key: 'emirates_id_expiry', width: 16 }, { header: 'Residence expiry', key: 'visa_expiry', width: 15 },
    { header: 'Date of birth', key: 'date_of_birth', width: 14 }, { header: 'Hire date', key: 'join_date', width: 14 },
    { header: 'Basic salary', key: 'basic_salary', width: 13 }, { header: 'Gross salary', key: 'total_salary', width: 13 },
    { header: 'Status', key: 'status', width: 10 }, { header: 'Cancelled on', key: 'cancelled_on', width: 14 }]
  const d = (v: any) => v ? String(v).slice(0, 10) : ''
  for (const r of rows as any[]) ws.addRow({ ...r, passport_expiry: d(r.passport_expiry), emirates_id_expiry: d(r.emirates_id_expiry), visa_expiry: d(r.visa_expiry), date_of_birth: d(r.date_of_birth), join_date: d(r.join_date), cancelled_on: d(r.cancelled_on), gender: r.gender === 'f' ? 'Female' : r.gender === 'm' ? 'Male' : '' })
  ws.getRow(1).font = { bold: true }
  const buf = await wb.xlsx.writeBuffer()
  const conn = await db().getConnection()
  try { await conn.beginTransaction(); await audit(conn, u.id, 'employees_export', 'employees', '', `${(rows as any[]).length} rows`); await conn.commit() } catch (e) { try { await conn.rollback() } catch {}; throw e } finally { conn.release() }
  setResponseHeader(event, 'content-type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet')
  setResponseHeader(event, 'content-disposition', 'attachment; filename="employees.xlsx"')
  return buf
})
