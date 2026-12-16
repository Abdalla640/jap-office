// Add a current-payroll draft row. Office/manager. Registered employee only, one row per employee per month.
export default defineEventHandler(async (event) => {
  const u = await requireUser(event)
  if (!['office', 'manager'].includes(u.role)) throw createError({ statusCode: 403 })
  const b = await readBody(event)
  const month = String(b?.month || ''); const emp = String(b?.employee_id || '').trim()
  const channel = ['bank', 'prepay', 'cash'].includes(b?.channel) ? b.channel : null
  const amount = Number(b?.amount)
  if (!/^\d{4}-\d{2}$/.test(month)) throw createError({ statusCode: 422, statusMessage: 'month_required' })
  if (!channel) throw createError({ statusCode: 422, statusMessage: 'channel_required' })
  if (!Number.isFinite(amount) || amount < 0) throw createError({ statusCode: 422, statusMessage: 'amount_invalid' })
  const [[e]] = await db().execute("SELECT file_no FROM employees WHERE file_no=? AND status<>'ended'", [emp]) as any
  if (!e) throw createError({ statusCode: 422, statusMessage: 'employee_not_found' })
  const conn = await db().getConnection()
  try {
    await conn.beginTransaction()
    const [[lk]] = await conn.execute("SELECT COUNT(*) AS n FROM payroll_current WHERE month=? AND status='locked' FOR UPDATE", [month]) as any
    if (Number(lk?.n) > 0) throw createError({ statusCode: 409, statusMessage: 'month_locked' })
    const [r] = await conn.execute('INSERT INTO payroll_current (month,employee_id,channel,amount,days,remark) VALUES (?,?,?,?,?,?)', [month, emp, channel, amount, String(b?.days || ''), String(b?.remark || '').slice(0, 300)])
    await audit(conn, u.id, 'payroll_add', 'payroll', month, `${emp} ${amount}`)
    await conn.commit()
    return { ok: true, id: (r as any).insertId }
  } catch (e: any) { try { await conn.rollback() } catch {}; if (String(e?.code) === 'ER_DUP_ENTRY') throw createError({ statusCode: 409, statusMessage: 'duplicate_row' }); throw e } finally { conn.release() }
})
