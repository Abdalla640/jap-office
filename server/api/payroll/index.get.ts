// Current payroll draft rows for a month, with totals and lock state. Registered employees only.
export default defineEventHandler(async (event) => {
  await requireUser(event)
  const q = getQuery(event)
  const [months] = await db().query('SELECT DISTINCT month FROM payroll_current ORDER BY month DESC') as any
  const month = String(q.month || (months[0] as any)?.month || '')
  if (!month) return { months: [], month: '', rows: [], totals: {}, locked: false }
  const [rows] = await db().query(`SELECT p.id,p.employee_id,p.channel,p.amount,p.days,p.remark,p.status,e.name_en,e.name_ar,e.is_test
    FROM payroll_current p LEFT JOIN employees e ON e.file_no=p.employee_id WHERE p.month=? ORDER BY p.employee_id`, [month]) as any
  const totals: any = { bank: 0, prepay: 0, cash: 0, all: 0 }
  for (const r of rows as any[]) { totals[r.channel] += Number(r.amount); totals.all += Number(r.amount) }
  return { months: (months as any[]).map(m => m.month), month, rows, totals, locked: (rows as any[]).length > 0 && (rows as any[]).every(r => r.status === 'locked') }
})
