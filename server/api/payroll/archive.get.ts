// Salary archive: sheets as received from the office email, by month/edition. Read-only.
export default defineEventHandler(async (event) => {
  await requireUser(event)
  const q = getQuery(event)
  const key = String(q.key || '')
  const [sources] = await db().query('SELECT * FROM payroll_sources ORDER BY month DESC, source_key') as any
  if (!key) return { sources }
  const [[src]] = await db().query('SELECT * FROM payroll_sources WHERE source_key=?', [key]) as any
  if (!src) throw createError({ statusCode: 404 })
  const [rows] = await db().query('SELECT source_row,employee_id,name,name_ar,amount,remark FROM payroll_rows WHERE source_key=? ORDER BY source_row', [key]) as any
  return { sources, source: src, rows }
})
