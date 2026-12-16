// One-click undo of the last edit (user, Dec 8 2026). Covers employee edits and saved addressees. The undo is written to the audit log in the same transaction.
const EMP_KEYS = ['name_en','name_ar','nationality','gender','job_title','job_title_ar','work_place_ar','work_place_en','passport_no','passport_expiry','emirates_id_expiry','visa_expiry','date_of_birth','join_date','basic_salary','total_salary','status','last_travel_date','last_return_date']
export default defineEventHandler(async (event) => {
  const u = await requireUser(event)
  const conn = await db().getConnection()
  try {
    await conn.beginTransaction()
    const [rows] = await conn.execute('SELECT * FROM undo_log WHERE undone=0 ORDER BY id DESC LIMIT 1 FOR UPDATE') as any
    const r = rows[0]
    if (!r) { await conn.rollback(); throw createError({ statusCode: 404, statusMessage: 'nothing_to_undo' }) }
    const before = JSON.parse(r.before_json)
    if (r.action === 'employee_update') {
      const ks = Object.keys(before).filter(k => EMP_KEYS.includes(k))
      if (ks.length) await conn.execute(`UPDATE employees SET ${ks.map(k => k + '=?').join(',')} WHERE file_no=?`, [...ks.map(k => before[k]), r.entity_id])
    } else if (r.action === 'addressee_save') {
      await conn.execute('DELETE FROM saved_addressees WHERE id=?', [Number(r.entity_id)])
    } else if (r.action === 'addressee_delete') {
      await conn.execute('INSERT INTO saved_addressees (id,name_en,name_ar,created_by) VALUES (?,?,?,?)', [Number(r.entity_id), before.name_en, before.name_ar, u.id])
    }
    await conn.execute('UPDATE undo_log SET undone=1 WHERE id=?', [r.id])
    await audit(conn, u.id, 'undo', r.action, r.entity_id, r.label)
    await conn.commit()
    return { ok: true, action: r.action }
  } catch (e) { try { await conn.rollback() } catch {} throw e } finally { conn.release() }
})
