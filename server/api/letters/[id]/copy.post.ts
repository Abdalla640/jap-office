// Copy a letter into a NEW DRAFT (any status source). Office only. The copy gets no reference number and no QR until it is issued through the normal flow; the serial counter is untouched.
export default defineEventHandler(async (event) => {
  const u = await requireUser(event, 'office')
  const id = Number(getRouterParam(event, 'id'))
  const conn = await db().getConnection()
  try {
    await conn.beginTransaction()
    const [rows] = await conn.execute('SELECT year,type,lang,employee_file_no,employee_name,addressee,addressee_other,body_html,body_dir,detail FROM letters WHERE id=? FOR UPDATE', [id]) as any
    if (!rows[0]) { await conn.rollback(); throw createError({ statusCode: 404, statusMessage: 'not_found' }) }
    const l = rows[0]
    const [res] = await conn.execute('INSERT INTO letters (year,type,lang,employee_file_no,employee_name,addressee,addressee_other,body_html,body_dir,detail,status,created_by) VALUES (?,?,?,?,?,?,?,?,?,?,"draft",?)',
      [Number(dubaiToday().slice(0, 4)), l.type, l.lang, l.employee_file_no, l.employee_name, l.addressee, l.addressee_other, l.body_html, l.body_dir, l.detail, u.id]) as any
    await audit(conn, u.id, 'letter_copy', 'letter', String(res.insertId), `from #${id} ${l.type} ${l.employee_file_no || ''}`)
    await conn.commit()
    return { id: res.insertId }
  } catch (e) { try { await conn.rollback() } catch {} throw e } finally { conn.release() }
})
