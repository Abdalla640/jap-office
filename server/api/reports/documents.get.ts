// E-archive: every stored employee document with its employee, newest first.
// ?archived=1 (office only): the deleted-documents archive — soft-deleted docs with who/when, for review and restore.
export default defineEventHandler(async (event) => {
  const u = await requireUser(event)
  if (String(getQuery(event).archived || '') === '1') {
    if (u.role !== 'office') throw createError({ statusCode: 403 })
    const [rows] = await db().query(`SELECT d.file_no, d.kind, MAX(d.deleted_at) deleted_at, MAX(d.page_no) pages, e.name_en, e.name_ar, usr.username deleted_by_name FROM employee_documents d JOIN employees e ON e.file_no=d.file_no LEFT JOIN users usr ON usr.id=d.deleted_by WHERE d.deleted_at IS NOT NULL GROUP BY d.file_no, d.kind, e.name_en, e.name_ar, usr.username ORDER BY deleted_at DESC LIMIT 300`) as any
    return rows
  }
  const [rows] = await db().query(`SELECT d.file_no, d.kind, MAX(d.created_at) created_at, MAX(d.page_no) pages, e.name_en, e.name_ar FROM employee_documents d JOIN employees e ON e.file_no=d.file_no WHERE d.deleted_at IS NULL GROUP BY d.file_no, d.kind, e.name_en, e.name_ar ORDER BY created_at DESC LIMIT 300`) as any
  return rows
})
