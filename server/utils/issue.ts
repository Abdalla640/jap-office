import type mysql from 'mysql2/promise'
// Shared by the direct issue (office final approval) and the manager's approval. Runs inside the caller's transaction.
export async function issueLetter(conn: mysql.PoolConnection, u: { id: number }, id: number, via: string): Promise<{ id: number, ref_no: string }> {
    const [rows] = await conn.execute('SELECT l.*, e.passport_expiry, e.passport_no FROM letters l LEFT JOIN employees e ON e.file_no=l.employee_file_no WHERE l.id=? FOR UPDATE', [id]) as any
    const l = rows[0]
    if (!l) { throw createError({ statusCode: 404, statusMessage: 'not_found' }) }
    if (l.status === 'issued') { return { id, ref_no: l.ref_no } } // same draft issued twice: no second ref
    if (l.status !== 'draft') { throw createError({ statusCode: 409, statusMessage: 'not_draft' }) }
    if (['rejected', 'cancelled'].includes(l.approval)) { throw createError({ statusCode: 409, statusMessage: 'request_closed' }) }
    const det = typeof l.detail === 'string' ? JSON.parse(l.detail || '{}') : (l.detail || {})
    if (passportBlocked({ passport_expiry: l.passport_expiry, passport_no: l.passport_no }, l.type, det.passportNo, l.body_html)) { throw passportExpiredError(l.employee_name, l.passport_expiry) }
    if (!det.font) { const [[sd]] = await conn.query('SELECT font_size, font_family FROM type_styles WHERE type=?', [l.type]) as any; if (sd) { det.font = { size: Number(sd.font_size), family: sd.font_family }; await conn.execute('UPDATE letters SET detail=? WHERE id=?', [JSON.stringify(det), id]) } }
    const yr = Number(dubaiToday().slice(0, 4))
    const series: 'OUT' | 'IN' = ((l.type !== 'covid' && isPaperIn(l.type)) || isForm(l.type) || l.type === 'eos') ? 'IN' : 'OUT'
    const { serial, ref } = await nextRef(conn, yr, series)
    await conn.execute('UPDATE letters SET ref_no=?, serial=?, series=?, year=?, status="issued", issued_at=NOW() WHERE id=?', [ref, serial, series, yr, id])
    await audit(conn, u.id, 'letter_issue', 'letter', ref, `${l.type} ${l.employee_file_no || ''}${l.edited_manually ? ' (edited)' : ''}${via ? ' [' + via + ']' : ''}`)
    const cust = await customLetterheads()
    const lh = letterheads(cust)
    await conn.execute('UPDATE letters SET approval=NULL, lh_top=?, lh_foot=? WHERE id=?', [lh.top || null, lh.foot || null, id])
    if (l.type === 'cancel' && l.employee_file_no) await conn.execute("UPDATE employees SET status='ended', cancelled_on=? WHERE file_no=?", [String(det.extra?.cdate || '').slice(0, 10) || new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Dubai' }), l.employee_file_no])
    if (l.type === 'leave' && det.extra?.start && det.extra?.end) await conn.execute('INSERT IGNORE INTO leave_records (letter_id,employee_file_no,ltype,start_date,end_date,exception_reason) VALUES (?,?,?,?,?,?)', [id, l.employee_file_no, String(det.extra.ltype || 'annual'), String(det.extra.start), String(det.extra.end), det.leave_exception || null])
    return { id, ref_no: ref }
}
