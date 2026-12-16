// Resolve one review item by human decision (office only, audited).
// Body: { action: 'document'|'hr_document'|'ignore', file_no?, kind?, reason? }
//  Tickets are parked (Abdullah 2026-12-16): no ticket filing from here.
//  - document:    replace employee_documents (file_no,kind,page 1); the old
//                 live row is archived (deleted_at set), never hard-deleted
//  - hr_document: general office document
//  - ignore:      stays recorded with the reason, bytes stay in quarantine
const DOC_KINDS = ['photo', 'passport', 'eid_front', 'eid_back', 'residence', 'insurance', 'contract', 'offer', 'licence', 'payslip', 'other']
export default defineEventHandler(async (event) => {
  const u = await requireUser(event, 'office')
  const id = Number(getRouterParam(event, 'id'))
  const body = await readBody(event).catch(() => ({})) as any
  const action = String(body?.action || '')
  if (!Number.isInteger(id) || id <= 0 || !['document', 'hr_document', 'ignore'].includes(action))
    throw createError({ statusCode: 400, statusMessage: 'bad_request' })
  const fileNo = String(body?.file_no || '').trim()
  const kind = String(body?.kind || '').trim()
  if (action === 'document' && !/^\d{1,20}$/.test(fileNo))
    throw createError({ statusCode: 400, statusMessage: 'file_no_required' })
  if (action === 'document' && !DOC_KINDS.includes(kind))
    throw createError({ statusCode: 400, statusMessage: 'kind_required' })

  const conn = await db().getConnection()
  try {
    await conn.beginTransaction()
    const [[a]] = await conn.query(
      `SELECT * FROM office_mail_attachments WHERE id=? AND status='review' FOR UPDATE`, [id]) as any
    if (!a) throw createError({ statusCode: 404, statusMessage: 'not_in_review' })
    let filedTable: string | null = null, filedId: number | null = null

    if (action === 'document') {
      if (a.kind === 'ticket') throw createError({ statusCode: 409, statusMessage: 'tickets_parked' })
      const [[emp]] = await conn.query('SELECT file_no FROM employees WHERE file_no=?', [fileNo]) as any
      if (!emp) throw createError({ statusCode: 400, statusMessage: 'unknown_employee' })
      const obj = await privateFileGet(String(a.storage_key))
      if (!obj || obj.data.length > 15_000_000)
        throw createError({ statusCode: 502, statusMessage: 'attachment_unavailable_or_too_large' })
      let pageNo = 1
      if (kind === 'other') {
        const [[mx]] = await conn.query(
          'SELECT COALESCE(MAX(page_no),0) AS m FROM employee_documents WHERE file_no=? AND kind=? AND deleted_at IS NULL',
          [fileNo, kind]) as any
        pageNo = Number(mx.m) + 1
      } else {
        await conn.execute(
          `UPDATE employee_documents SET deleted_at=NOW(), deleted_by=?
            WHERE file_no=? AND kind=? AND page_no=1 AND deleted_at IS NULL`, [u.id, fileNo, kind])
      }
      const [r] = await conn.execute(
        `INSERT INTO employee_documents (file_no, kind, mime, data, page_no, storage, uploaded_by)
         VALUES (?,?,?,?,?,'db',?)`,
        [fileNo, kind, a.mime, obj.data, pageNo, u.id]) as any
      filedTable = 'employee_documents'; filedId = Number(r.insertId)
    } else if (action === 'hr_document') {
      const [[i]] = await conn.query(
        'SELECT subject, from_email FROM office_mail_intake WHERE id=?', [a.intake_id]) as any
      const [r] = await conn.execute(
        `INSERT INTO hr_documents (kind, to_email, subject, body, attachment_name)
         VALUES ('email_attachment',?,?,?,?)`,
        [i?.from_email || '', i?.subject || '', `storage_key=${a.storage_key} sha256=${a.sha256}`,
         a.original_name]) as any
      filedTable = 'hr_documents'; filedId = Number(r.insertId)
    }
    await conn.execute(
      `UPDATE office_mail_attachments
          SET status=?, file_no=?, kind=?, filed_table=?, filed_id=?,
              resolved_by=?, resolved_at=NOW(), review_reason=COALESCE(?, review_reason)
        WHERE id=?`,
      [action === 'ignore' ? 'ignored' : 'filed',
       action === 'document' ? fileNo : null,
       action === 'document' ? kind : a.kind,
       filedTable, filedId, u.id,
       action === 'ignore' ? String(body?.reason || 'ignored_by_office').slice(0, 120) : null,
       id])
    await audit(conn, u.id, `office_mail_review_${action}`, 'office_mail_attachments', String(id),
      filedTable ? `${filedTable}#${filedId} file_no=${fileNo}` : String(body?.reason || ''))
    await conn.commit()
    return { ok: true, filed_table: filedTable, filed_id: filedId }
  } catch (err) {
    await conn.rollback().catch(() => {})
    throw err
  } finally { conn.release() }
})
