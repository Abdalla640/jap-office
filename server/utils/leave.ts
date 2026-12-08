import type mysql from 'mysql2/promise'
import { LEAVE_ALLOWANCE, LEAVE_MAX_2Y, PAID_TYPES, usedPaid, twoYearTotal, overlaps, leaveDays, type LeaveRec } from '../../shared/leave'
export async function recsFor(conn: mysql.Pool | mysql.PoolConnection, fileNo: string): Promise<LeaveRec[]> {
  const [rows] = await conn.execute("SELECT r.ltype, r.start_date, r.end_date FROM leave_records r JOIN letters l ON l.id=r.letter_id WHERE r.employee_file_no=? AND l.status='issued'", [fileNo]) as any
  return rows.map((r: any) => ({ ltype: r.ltype, start_date: String(r.start_date).slice(0, 10), end_date: String(r.end_date).slice(0, 10) }))
}
export async function leaveCheck(conn: mysql.Pool | mysql.PoolConnection, fileNo: string, ltype: string, start: string, end: string) {
  const recs = await recsFor(conn, fileNo)
  const days = leaveDays(start, end), used = usedPaid(recs)
  const paid = PAID_TYPES.includes(ltype)
  const total2y = twoYearTotal([...recs, { ltype, start_date: start, end_date: end }], end)
  return { days, paid, balance: LEAVE_ALLOWANCE - used, balance_after: LEAVE_ALLOWANCE - used - (paid ? days : 0), total2y, max2y: LEAVE_MAX_2Y, needs_exception: total2y > LEAVE_MAX_2Y, overlap_days: overlaps(recs, start, end) }
}
