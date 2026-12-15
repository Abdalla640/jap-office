// Executive-manager dashboard summary. Manager role ONLY (403 for office):
// this is the manager's own landing data, separate from the office dashboard
// (/api/dashboard, unchanged). Read-only: no writes, no audit entry, and it
// never touches office permissions ("المكتب هو الأساس").
// "His own data" in the current schema = the approval queue sent to him
// (letters.approval='submitted') + his own decisions (request_events where
// user_id = him). Employees/payroll/documents are shared office records, so
// they are summarised here as counts/totals only, not duplicated per user.
import { nearestExpiryAlertSql, expiredAlertSql } from '../../../shared/expiryAlerts'

export default defineEventHandler(async (event) => {
  const me = await requireUser(event, 'manager')
  const q = async (sql: string, args: any[] = []) => ((await db().execute(sql, args)) as any)[0][0].c as number
  const min = nearestExpiryAlertSql
  const w = (days: number) => `SELECT COUNT(*) c FROM employees WHERE status<>'ended' AND is_test=0 AND ${min} BETWEEN CURDATE() AND DATE_ADD(CURDATE(), INTERVAL ${days} DAY)`

  // Approval queue: requests the office sent to the manager, oldest first
  // (the one waiting longest is the most urgent for him).
  const [pending] = await db().query(
    `SELECT id,type,employee_file_no,employee_name,created_at,
            DATEDIFF(CURDATE(), DATE(created_at)) waiting_days
     FROM letters WHERE status='draft' AND approval='submitted'
     ORDER BY created_at ASC LIMIT 50`) as any

  // Latest payroll month: totals only (per channel), lock state, budget plan.
  const [months] = await db().query('SELECT DISTINCT month FROM payroll_current ORDER BY month DESC LIMIT 1') as any
  const month = (months[0] as any)?.month || ''
  let payroll: any = { month: '', rows: 0, totals: { bank: 0, prepay: 0, cash: 0, all: 0 }, locked: false, planned: null }
  if (month) {
    const [rows] = await db().execute(
      `SELECT channel, COUNT(*) c, COALESCE(SUM(amount),0) s,
              SUM(status='locked') locked_rows
       FROM payroll_current WHERE month=? GROUP BY channel`, [month]) as any
    let totalRows = 0, lockedRows = 0
    for (const r of rows as any[]) {
      payroll.totals[r.channel] = Number(r.s)
      payroll.totals.all += Number(r.s)
      totalRows += Number(r.c); lockedRows += Number(r.locked_rows || 0)
    }
    const [bud] = await db().execute('SELECT planned FROM budget_months WHERE month=?', [month]) as any
    payroll = { ...payroll, month, rows: totalRows, locked: totalRows > 0 && lockedRows === totalRows, planned: bud[0] ? Number(bud[0].planned) : null }
  }

  // His own recent decisions + this month's counts.
  const [myDecisions] = await db().execute(
    `SELECT re.action, re.reason, re.at, l.id letter_id, l.type, l.employee_name, l.employee_file_no, l.ref_no
     FROM request_events re JOIN letters l ON l.id = re.letter_id
     WHERE re.user_id = ? ORDER BY re.at DESC, re.id DESC LIMIT 10`, [me.id]) as any
  const [myMonth] = await db().execute(
    `SELECT action, COUNT(*) c FROM request_events
     WHERE user_id = ? AND at >= DATE_FORMAT(CURDATE(), '%Y-%m-01')
     GROUP BY action`, [me.id]) as any
  const decisionsThisMonth: Record<string, number> = { approve: 0, reject: 0, return: 0 }
  for (const r of myMonth as any[]) if (r.action in decisionsThisMonth) decisionsThisMonth[r.action] = Number(r.c)

  return {
    me: { id: me.id, username: me.username, role: me.role },
    employees: {
      total: await q("SELECT COUNT(*) c FROM employees WHERE status<>'ended' AND is_test=0"),
      active: await q("SELECT COUNT(*) c FROM employees WHERE status='active' AND is_test=0"),
      onLeave: await q("SELECT COUNT(*) c FROM employees WHERE status='leave' AND is_test=0"),
      ended: await q("SELECT COUNT(*) c FROM employees WHERE status='ended' AND is_test=0")
    },
    documents: {
      expired: await q(`SELECT COUNT(*) c FROM employees WHERE status<>'ended' AND is_test=0 AND ${expiredAlertSql}`),
      expiring30: await q(w(30)), expiring60: await q(w(60)), expiring90: await q(w(90))
    },
    approvals: {
      pendingCount: await q("SELECT COUNT(*) c FROM letters WHERE status='draft' AND approval='submitted'"),
      returnedCount: await q("SELECT COUNT(*) c FROM letters WHERE status='draft' AND approval='returned'"),
      issuedThisMonth: await q("SELECT COUNT(*) c FROM letters WHERE status='issued' AND issued_at >= DATE_FORMAT(CURDATE(), '%Y-%m-01')"),
      pending: (pending as any[]).map(l => ({ ...l, created_at: String(l.created_at), waiting_days: Number(l.waiting_days) }))
    },
    payroll,
    mine: { decisionsThisMonth, recent: (myDecisions as any[]).map(r => ({ ...r, at: String(r.at) })) }
  }
})
