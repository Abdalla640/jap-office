// Salary budget inside Payroll: planned amounts per month against actual payroll plus employee dues (EOS settlements and leave payouts), per year with quarter/half/nine-month totals. Fiscal year January-December.
import { eos, leaveEncashment } from '../../../shared/eos'
export default defineEventHandler(async (event) => {
  await requireUser(event)
  const q = getQuery(event)
  const [years] = await db().query(`SELECT DISTINCT y FROM (SELECT LEFT(month,4) y FROM payroll_current UNION SELECT LEFT(month,4) y FROM budget_months) x ORDER BY y DESC`) as any
  const year = String(q.year || (years[0] as any)?.y || '')
  const [pm] = await db().query('SELECT month, planned, note FROM budget_months WHERE LEFT(month,4)=?', [year]) as any
  const [am] = await db().query('SELECT month, SUM(amount) actual FROM payroll_current WHERE LEFT(month,4)=? GROUP BY month', [year]) as any
  const pmap: Record<string, any> = {}; for (const r of pm as any[]) pmap[r.month] = r
  const amap: Record<string, number> = {}; for (const r of am as any[]) amap[r.month] = Number(r.actual)
  // employee dues: issued EOS settlements (gratuity + leave encashment) and leave payouts (leave salary requested), per month issued
  const [emps2] = await db().query('SELECT file_no, join_date, basic_salary FROM employees') as any
  const emap: Record<string, any> = {}; for (const e of emps2 as any[]) emap[e.file_no] = e
  const dues: Record<string, number> = {}
  const addD = (m: string, v: number) => { dues[m] = Math.round(((dues[m] || 0) + v) * 100) / 100 }
  const parseD = (r: any) => { const d = typeof r.detail === 'string' ? JSON.parse(r.detail || '{}') : (r.detail || {}); return d.extra || d }
  // dues fall in the month the employee's service ends (EOS) / the leave starts (leave payout), not the issue month
  const [eosRows] = await db().query("SELECT employee_file_no, detail, DATE_FORMAT(issued_at,'%Y-%m') im FROM letters WHERE type='eos' AND status='issued'") as any
  for (const r of eosRows as any[]) {
    const d = parseD(r), e = emap[r.employee_file_no] || {}
    const basic = Number(d.basic || e.basic_salary || 0)
    const res = eos(String(e.join_date || d.end || '').slice(0, 10), String(d.end || '').slice(0, 10), Number(d.unpaid || 0), basic)
    const lv = leaveEncashment(basic, Number(d.leave_days || 0))
    addD(String(d.end || '').slice(0, 7) || r.im, res.final + lv.amount)
  }
  const [lvRows] = await db().query("SELECT employee_file_no, detail, DATE_FORMAT(issued_at,'%Y-%m') im FROM letters WHERE type='leave' AND status='issued'") as any
  for (const r of lvRows as any[]) {
    const d = parseD(r), e = emap[r.employee_file_no] || {}
    if (String(d.adv) !== '1') continue
    const basic = Number(e.basic_salary || 0)
    const a = new Date(String(d.start).slice(0, 10)), b2 = new Date(String(d.end).slice(0, 10))
    const days = Math.max(Math.round((b2.getTime() - a.getTime()) / 864e5) + 1, 0)
    addD(String(d.start || '').slice(0, 7) || r.im, Math.round(days * basic * 12 / 365 * 100) / 100)
  }
  const months: any[] = []
  for (let m = 1; m <= 12; m++) {
    const k = year + '-' + String(m).padStart(2, '0')
    const planned = pmap[k] ? Number(pmap[k].planned) : null
    const payroll = amap[k] ?? 0
    const d2 = dues[k] || 0
    const actual = Math.round((payroll + d2) * 100) / 100
    months.push({ month: k, planned, note: pmap[k]?.note || '', payroll, dues: d2, actual, diff: planned === null ? null : actual - planned })
  }
  const span = (a: number, b: number) => { const s = months.slice(a - 1, b); return { planned: s.reduce((t, r) => t + (r.planned ?? 0), 0), payroll: s.reduce((t, r) => t + r.payroll, 0), dues: s.reduce((t, r) => t + r.dues, 0), actual: s.reduce((t, r) => t + r.actual, 0) } }
  const totals = { q1: span(1, 3), q2: span(4, 6), q3: span(7, 9), q4: span(10, 12), h1: span(1, 6), h2: span(7, 12), m9: span(1, 9), year: span(1, 12) }
  const yearSet = new Set<string>((years as any[]).map(r => String(r.y)))
  for (const k of Object.keys(dues)) yearSet.add(k.slice(0, 4))
  return { years: [...yearSet].sort().reverse(), year, months, totals }
})
