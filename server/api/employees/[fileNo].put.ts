import { EmployeeInput } from '../../../shared/employee'
export default defineEventHandler(async (event) => {
  const u = await requireUser(event, 'office')
  const fileNo = getRouterParam(event, 'fileNo')!
  const body = await readBody(event)
  const r = EmployeeInput.safeParse({ ...body, file_no: fileNo })
  if (!r.success) throw createError({ statusCode: 422, statusMessage: 'invalid', data: r.error.flatten().fieldErrors })
  const e = r.data
  const conn = await db().getConnection()
  try {
    await conn.beginTransaction()
    const [old] = await conn.execute('SELECT * FROM employees WHERE file_no=? FOR UPDATE', [fileNo]) as any
    if (!old[0]) { await conn.rollback(); throw createError({ statusCode: 404 }) }
    const keys = ['name_en','name_ar','nationality','gender','job_title','job_title_ar','work_place_ar','work_place_en','passport_no','passport_expiry','emirates_id_expiry','visa_expiry','date_of_birth','join_date','basic_salary','total_salary','residence_file_no','status','notes','emirates_id_no','passport_issue','visa_from','phone_dubai','phone_home','last_travel_date','last_return_date'] as const
    const upd = keys.filter(k => (e as any)[k] !== undefined && (k in body))
    const changed = upd.filter(k => String(old[0][k] ?? '') !== String((e as any)[k] ?? ''))
    const salChanged = upd.some(k => (k === 'basic_salary' || k === 'total_salary') && Number(old[0][k] ?? 0) !== Number((e as any)[k] ?? 0))
    if (salChanged) {
      const eff = String((body as any).salary_effective || '')
      const reason = String((body as any).salary_reason || '').trim()
      const appr = String((body as any).salary_approved_by || '').trim()
      // Effective date + reason required; approver optional (his Dec 9 19:27 point 10 removed the
      // mandatory-approver restriction; reason + before/after history stay).
      if (!/^\d{4}-\d{2}-\d{2}$/.test(eff) || !reason) { await conn.rollback(); throw createError({ statusCode: 422, statusMessage: 'salary_meta_required' }) }
      const [locked] = await conn.execute("SELECT 1 FROM payroll_current WHERE status='locked' AND month >= ? LIMIT 1", [eff.slice(0, 7)]) as any
      if (locked[0]) { await conn.rollback(); throw createError({ statusCode: 409, statusMessage: 'salary_closed_month' }) }
    }
    await conn.execute(`UPDATE employees SET ${upd.map(k => k + '=?').join(',')} WHERE file_no=?`, [...upd.map(k => (e as any)[k]), fileNo])
    if (salChanged) await conn.execute('INSERT INTO salary_history (file_no,prev_basic_salary,prev_total_salary,basic_salary,total_salary,effective_from,reason,approved_by,created_by) VALUES (?,?,?,?,?,?,?,?,?)', [fileNo, old[0].basic_salary, old[0].total_salary, (e as any).basic_salary, (e as any).total_salary, String((body as any).salary_effective).slice(0, 10), String((body as any).salary_reason).trim().slice(0, 300), String((body as any).salary_approved_by).trim().slice(0, 100), u.id])
    if (changed.length) await conn.execute('INSERT INTO undo_log (user_id,action,entity_id,label,before_json) VALUES (?,?,?,?,?)', [u.id, 'employee_update', fileNo, changed.join(','), JSON.stringify(Object.fromEntries(changed.map(k => [k, old[0][k] ?? null])))])
    await audit(conn, u.id, 'employee_update', 'employee', fileNo, changed.join(','))
    await conn.commit()
    return { file_no: fileNo, changed }
  } catch (err) { try { await conn.rollback() } catch {} throw err } finally { conn.release() }
})
