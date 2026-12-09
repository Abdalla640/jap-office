// E-archive: every stored employee document with its employee, newest first.
export default defineEventHandler(async (event) => {
  await requireUser(event)
  const [rows] = await db().query(`SELECT d.file_no, d.kind, MAX(d.created_at) created_at, MAX(d.page_no) pages, e.name_en, e.name_ar FROM employee_documents d JOIN employees e ON e.file_no=d.file_no GROUP BY d.file_no, d.kind, e.name_en, e.name_ar ORDER BY created_at DESC LIMIT 300`) as any
  return rows
})
