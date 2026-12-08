// CSV of a month's current-payroll rows, as written (Excel-friendly BOM). The bank-export sheet, no extra employee data.
export default defineEventHandler(async (event) => {
  await requireUser(event)
  const month = String(getQuery(event).month || '')
  const [rows] = await db().query('SELECT employee_id,channel,amount,days,remark FROM payroll_current WHERE month=? ORDER BY employee_id', [month]) as any
  const esc = (v: any) => { const s = String(v ?? ''); return /[",\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s }
  const out = ['Month,EmployeeID,Channel,Amount,Days,Remark', ...(rows as any[]).map(r => [month, r.employee_id, r.channel, r.amount, r.days, r.remark].map(esc).join(','))].join('\r\n')
  setResponseHeader(event, 'content-type', 'text/csv; charset=utf-8')
  setResponseHeader(event, 'content-disposition', `attachment; filename="payroll-${month}.csv"`)
  return '﻿' + out
})
