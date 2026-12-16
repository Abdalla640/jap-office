// CSV of a month's current-payroll rows (Excel-friendly BOM). Bank details (IBAN / SWIFT / payroll card)
// are joined LIVE from employee_bank at export time, per his Dec 9 rule: payroll always reflects the
// current employee file values, never frozen snapshots. Employee name comes from the live file too.
export default defineEventHandler(async (event) => {
  const u = await requireUser(event)
  const month = String(getQuery(event).month || '')
  // Downloading the bank/WPS file for a LOCKED month marks it as sent: a later reopen of that
  // month is then blocked (his Dec 9 14:21 approval of the payroll-reopen guard).
  const [rows] = await db().query(
    `SELECT pc.employee_id, pc.channel, pc.amount, pc.days, pc.remark,
            e.name_en, e.name_ar, eb.iban, eb.swift, eb.payroll_card
     FROM payroll_current pc
     LEFT JOIN employees e ON e.file_no = pc.employee_id
     LEFT JOIN employee_bank eb ON eb.file_no = pc.employee_id
     WHERE pc.month=? ORDER BY pc.employee_id`, [month]) as any
  const esc = (v: any) => { let s = String(v ?? ''); if (/^[=+\-@\t\r]/.test(s)) s = "'" + s; return /[",\n\r]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s }
  const out = ['Month,EmployeeID,Name,NameAR,Channel,Amount,Days,Remark,IBAN,SWIFT,PayrollCard', ...(rows as any[]).map(r => [month, r.employee_id, r.name_en, r.name_ar, r.channel, r.amount, r.days, r.remark, r.iban, r.swift, r.payroll_card].map(esc).join(','))].join('\r\n')
  const [[lk]] = await db().execute("SELECT COUNT(*) AS n FROM payroll_current WHERE month=? AND status='locked'", [month]) as any
  if (Number(lk?.n) > 0) {
    await db().execute(`INSERT INTO payroll_month_state (month, bank_file_sent, bank_file_sent_at, bank_file_sent_by)
      VALUES (?, 1, NOW(), ?) ON DUPLICATE KEY UPDATE bank_file_sent=1, bank_file_sent_at=COALESCE(bank_file_sent_at, NOW()), bank_file_sent_by=COALESCE(bank_file_sent_by, VALUES(bank_file_sent_by))`, [month, u.username])
  }
  setResponseHeader(event, 'content-type', 'text/csv; charset=utf-8')
  setResponseHeader(event, 'content-disposition', `attachment; filename="payroll-${month}.csv"`)
  return '﻿' + out
})
