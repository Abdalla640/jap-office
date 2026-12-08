// End-of-service, exactly the formulas of "ARP HR End of service calculator - Labor Law.xlsx" (office Drive).
// Dates are 'YYYY-MM-DD'. No other source is used.
const parse = (s: string) => { const [y, m, d] = s.split('-').map(Number); return { y: y!, m: m!, d: d! } }
const dim = (y: number, m: number) => new Date(Date.UTC(y, m, 0)).getUTCDate()
const r2 = (n: number) => Math.round((n + Number.EPSILON) * 100) / 100
const toDay = (s: string) => Date.UTC(...(s.split('-').map((v, i) => (i === 1 ? +v - 1 : +v)) as [number, number, number])) / 86400000
const fromDay = (n: number) => new Date(n * 86400000).toISOString().slice(0, 10)
export function eos(hire: string, termination: string, unpaidDays: number, basic: number) {
  const end = fromDay(toDay(termination) - unpaidDays)            // E4 = B7 - B9
  const a = parse(hire), b = parse(end)
  const fullMonths = Math.max((b.y * 12 + b.m) - (a.y * 12 + a.m), 0)   // C17
  const months = fullMonths + b.d / dim(b.y, b.m) - (a.d - 1) / dim(a.y, a.m) // C23
  const m = r2(months)                                            // E6
  const eligible = m >= 12 ? m : 0                                // E8 (zero under one year)
  const p1 = Math.min(eligible, 60), p2 = eligible - p1           // E10, E12
  const v1 = r2(p1 * 21 * basic / 365)                            // E14
  const v2 = Math.round(p2 * basic / 12)                          // E16
  const total = v1 + v2                                           // E18
  const final = r2(total > basic * 24 ? basic * 24 : total)       // E20, E22
  return { terminationAfterUnpaid: end, months: m, period1: p1, period2: r2(p2), value1: v1, value2: v2, total: r2(total), final }
}
// Leave encashment at end of service (office rule): remaining balance capped at 60 days, daily = basic*12/365.
export function leaveEncashment(basic: number, remainingDays: number) {
  const days = Math.min(Math.max(remainingDays, 0), 60)
  const daily = basic * 12 / 365
  return { days, daily: r2(daily), amount: r2(daily * days) }
}
