// E-archive: every stored employee document with its employee, newest first.
export default defineEventHandler(async (event) => {
  await requireUser(event)
  const [rows] = await db().query(`SELECT d.file_no, d.kind, d.created_at, e.name_en, e.name_ar FROM employee_documents d JOIN employees e ON e.file_no=d.file_no ORDER BY d.created_at DESC LIMIT 300`) as any
  return rows
})
