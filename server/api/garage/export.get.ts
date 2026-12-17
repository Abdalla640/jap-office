// Excel of the whole garage (Abdullah 2026-12-16): every vehicle, its data,
// user name, fuel option and unpaid fines. Login required.
import ExcelJS from 'exceljs'
export default defineEventHandler(async (event) => {
  await requireUser(event)
  await ensureGarageTables()
  const [vehicles] = await db().query(
    `SELECT v.*, COALESCE(SUM(CASE WHEN f.status='unpaid' THEN f.amount END),0) fines_total,
            SUM(CASE WHEN f.status='unpaid' THEN 1 ELSE 0 END) fines_count
     FROM garage_vehicles v LEFT JOIN garage_fines f
       ON f.plate_code=v.plate_code AND f.plate_no=v.plate_no
     GROUP BY v.id ORDER BY LENGTH(v.plate_no), v.plate_no, v.plate_code`) as any
  const wb = new ExcelJS.Workbook()
  const ws = wb.addWorksheet('الجراج')
  ws.views = [{ rightToLeft: true }]
  const head = ['اللوحة', 'الحرف', 'الرقم', 'الإمارة', 'الماركة', 'الموديل', 'سنة الصنع', 'اللون',
    'رقم الشاسيه', 'رقم المحرك', 'انتهاء الملكية', 'انتهاء التأمين', 'شركة التأمين', 'رقم البوليصة',
    'الحالة', 'نوع المركبة', 'اسم المستخدم', 'يوجد بها شريحة VIP tag', 'نسخة الملكية (الوجه الأمامي)', 'نسخة الملكية (الوجه الخلفي)', 'عدد المخالفات', 'إجمالي المخالفات']
  ws.addRow(head).font = { bold: true }
  const d = (x: any) => x ? String(x).slice(0, 10) : ''
  for (const v of vehicles) ws.addRow([
    `${v.plate_code} ${v.plate_no}`, v.plate_code, v.plate_no, v.emirate, v.make, v.model, v.year, v.color,
    v.chassis, v.engine, d(v.mulkiya_expiry), d(v.insurance_expiry), v.insurer, v.policy_no, v.status,
    v.vehicle_type === 'boat_trailer' ? 'مقطورة قوارب' : 'سيارة',
    v.user_name, v.has_fuel === 1 ? 'نعم' : v.has_fuel === 0 ? 'لا' : '',
    v.mulkiya_mime ? 'موجودة' : '', v.mulkiya_back_mime ? 'موجودة' : '',
    Number(v.fines_count || 0), Number(v.fines_total || 0)])
  ws.columns.forEach(c => { c.width = 16 })
  ws.autoFilter = { from: 'A1', to: `V${vehicles.length + 1}` }
  const buf = await wb.xlsx.writeBuffer()
  setHeader(event, 'content-type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet')
  setHeader(event, 'content-disposition', 'attachment; filename="garage.xlsx"')
  return Buffer.from(buf as any)
})
