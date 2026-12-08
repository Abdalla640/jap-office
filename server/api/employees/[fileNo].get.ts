export default defineEventHandler(async (event) => {
  await requireUser(event)
  const [rows] = await db().execute('SELECT * FROM employees WHERE file_no=?', [getRouterParam(event, 'fileNo') ?? '']) as any
  if (!rows[0]) throw createError({ statusCode: 404 })
  const [docs] = await db().query('SELECT kind, created_at FROM employee_documents WHERE file_no=?', [getRouterParam(event, 'fileNo') ?? '']) as any
  const [bank] = await db().query('SELECT iban, swift, payroll_card, source_month, updated_at FROM employee_bank WHERE file_no=?', [getRouterParam(event, 'fileNo') ?? '']) as any
  return { ...rows[0], documents: docs, bank: bank[0] || null }
})
