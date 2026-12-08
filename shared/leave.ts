// Leave rules (user, Nov 26 to Dec 1 2026; /memory/knowledge/procedures/office-leave-and-eos-rules.md).
// Balance: 60 days from 01/01/2026 minus approved PAID leave; each day counted once. Travel day and return day are working days, not leave days.
// Max 90 leave days per two years; going over needs an exception with a written reason from the office.
export const LEAVE_START = '2026-01-01'
export const LEAVE_ALLOWANCE = 60
export const LEAVE_MAX_2Y = 90
export const PAID_TYPES = ['annual']  // only annual leave is deducted from the 60-day balance (user, Dec 8 2026)
const d = (s: string) => Date.UTC(+s.slice(0, 4), +s.slice(5, 7) - 1, +s.slice(8, 10))
const iso = (ms: number) => new Date(ms).toISOString().slice(0, 10)
export type LeaveRec = { ltype: string, start_date: string, end_date: string }
/** Leave days of one request: every calendar day from start to end except the travel day and the return day. */
export function leaveDaySet(start: string, end: string): string[] {
  const a = d(start), b = d(end); if (!(b >= a)) return []
  const out: string[] = []; for (let t = a + 86400000; t < b; t += 86400000) out.push(iso(t)); return out
}
export const leaveDays = (start: string, end: string) => leaveDaySet(start, end).length
export function usedPaid(recs: LeaveRec[], from = LEAVE_START): number {
  const set = new Set<string>(); for (const r of recs) if (PAID_TYPES.includes(r.ltype)) for (const x of leaveDaySet(r.start_date, r.end_date)) if (x >= from) set.add(x); return set.size
}
/** All leave days (any type) in the two years ending at `end` (inclusive). */
export function twoYearTotal(recs: LeaveRec[], end: string): number {
  const lo = iso(d(end) - 730 * 86400000), set = new Set<string>()
  for (const r of recs) for (const x of leaveDaySet(r.start_date, r.end_date)) if (x > lo && x <= end) set.add(x); return set.size
}
export function overlaps(recs: LeaveRec[], start: string, end: string): string[] {
  const mine = new Set(leaveDaySet(start, end)); const o = new Set<string>()
  for (const r of recs) for (const x of leaveDaySet(r.start_date, r.end_date)) if (mine.has(x)) o.add(x); return [...o].sort()
}
