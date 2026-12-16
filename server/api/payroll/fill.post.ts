// Fill a month's draft payroll from the employee files (his Dec 9 rule: payroll always recomputes
// from the CURRENT employee file values, never frozen snapshots). Office/manager.
// One row per active employee with a salary; channel picked live from employee_bank
// (iban -> bank, payroll_card -> prepay, neither -> cash). Skips employees already on the month.
// Refuses locked months; locked months stay frozen by definition.
export default defineEventHandler(async (event) => {
  const u = await requireUser(event)
  if (!['office', 'manager'].includes(u.role)) throw createError({ statusCode: 403 })
  const b = await readBody(event)
  const month = String(b?.month || '')
  if (!/^\d{4}-\d{2}$/.test(month)) throw createError({ statusCode: 422, statusMessage: 'month_required' })
  const conn = await db().getConnection()
  try {
    await conn.beginTransaction()
    const [[m]] = await conn.execute("SELECT COUNT(*) AS n FROM payroll_current WHERE month=? AND status='locked' FOR UPDATE", [month]) as any
    if (Number(m?.n) > 0) throw createError({ statusCode: 409, statusMessage: 'month_locked' })
    const [emps] = await conn.execute(
      `SELECT e.file_no, e.total_salary,
              eb.iban, eb.payroll_card
       FROM employees e
       LEFT JOIN employee_bank eb ON eb.file_no = e.file_no
       LEFT JOIN payroll_current pc ON pc.month = ? AND pc.employee_id = e.file_no
       WHERE e.is_test=0 AND e.status <> 'ended' AND e.total_salary > 0 AND pc.id IS NULL
       ORDER BY e.file_no`, [month]) as any
    let added = 0
    for (const e of emps as any[]) {
      const channel = e.iban ? 'bank' : e.payroll_card ? 'prepay' : 'cash'
      await conn.execute('INSERT INTO payroll_current (month,employee_id,channel,amount,days,remark) VALUES (?,?,?,?,?,?)',
        [month, e.file_no, channel, Number(e.total_salary), '', ''])
      added++
    }
    await audit(conn, u.id, 'payroll_fill', 'payroll', month, `${added} rows from employee files`)
    await conn.commit()
    return { ok: true, added }
  } catch (e: any) {
    try { await conn.rollback() } catch {}
    if (e?.statusCode) throw e
    throw e
  } finally { conn.release() }
})
