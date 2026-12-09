// Lock or reopen all rows of a month (مثبّت للمراجعة / مسودة).
// Lock: office/manager. REOPEN: MANAGER ONLY with a written reason (his Dec 9 14:21 "اوك" on the
// stricter reopen rule, superseding the earlier office-reopen behavior). A snapshot of the month
// is kept before BOTH lock and reopen. Reopen is BLOCKED once the bank file was downloaded for
// the month (payroll_month_state.bank_file_sent). On reopen, untouched draft rows recalculate
// from the CURRENT employee file salaries (rows with manual days/remark are left as-is).
// Audit in the same transaction.
export default defineEventHandler(async (event) => {
  const u = await requireUser(event)
  if (!['office', 'manager'].includes(u.role)) throw createError({ statusCode: 403 })
  const b = await readBody(event)
  const month = String(b?.month || '')
  const to = b?.lock ? 'locked' : 'draft'
  const reason = String(b?.reason || '').trim().slice(0, 300)
  if (!b?.lock) {
    if (u.role !== 'manager') throw createError({ statusCode: 403, statusMessage: 'reopen_manager_only' })
    if (!reason) throw createError({ statusCode: 400, statusMessage: 'reopen_reason_required' })
  }
  const conn = await db().getConnection()
  try {
    await conn.beginTransaction()
    if (!b?.lock) {
      const [[bf]] = await conn.execute('SELECT bank_file_sent FROM payroll_month_state WHERE month=? FOR UPDATE', [month]) as any
      if (bf && Number(bf.bank_file_sent)) { await conn.rollback(); throw createError({ statusCode: 422, statusMessage: 'bank_file_sent' }) }
    }
    const [rows] = await conn.execute('SELECT employee_id,channel,amount,days,remark,status FROM payroll_current WHERE month=?', [month]) as any
    await conn.execute('INSERT INTO payroll_snapshots (month,data,reason,created_by) VALUES (?,?,?,?) ON DUPLICATE KEY UPDATE data=VALUES(data), reason=VALUES(reason), created_by=VALUES(created_by), created_at=CURRENT_TIMESTAMP', [month, JSON.stringify(rows), reason || null, u.id])
    await conn.execute('UPDATE payroll_current SET status=? WHERE month=?', [to, month])
    let recalc = 0
    if (!b?.lock) {
      // Auto-recalc on reopen: untouched rows follow the current employee file salary.
      const [r] = await conn.execute(`UPDATE payroll_current pc JOIN employees e ON e.file_no = pc.employee_id
        SET pc.amount = e.total_salary
        WHERE pc.month = ? AND pc.status = 'draft' AND pc.days = '' AND pc.remark = '' AND e.total_salary > 0`, [month]) as any
      recalc = (r as any).affectedRows || 0
    }
    await audit(conn, u.id, b?.lock ? 'payroll_lock' : 'payroll_unlock', 'payroll', month, b?.lock ? '' : `${reason} (recalc ${recalc})`)
    await conn.commit()
    return { ok: true, recalc }
  } catch (e) { try { await conn.rollback() } catch {} throw e } finally { conn.release() }
})
