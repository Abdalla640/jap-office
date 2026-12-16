// Approve (or re-approve after failure) and, only if both send gates are on,
// send immediately through the gmail.send grant. Approving with gates off
// records the approval and sends nothing. Office only, audited.
import { canTransition } from '../../../../shared/mailPipeline'
import { sendApprovedOutbox } from '../../../utils/officeMailOutbox'

export default defineEventHandler(async (event) => {
  const u = await requireUser(event, 'office')
  const id = Number(getRouterParam(event, 'id'))
  const body = await readBody(event).catch(() => ({})) as any
  if (!Number.isInteger(id) || id <= 0 || body?.action !== 'approve')
    throw createError({ statusCode: 400, statusMessage: 'bad_request' })
  const [[row]] = await db().query('SELECT status FROM office_mail_outbox WHERE id=?', [id]) as any
  if (!row) throw createError({ statusCode: 404 })
  // failed -> pending_approval -> approved (retry always re-approves)
  if (row.status === 'failed' && canTransition('failed', 'pending_approval'))
    await db().execute("UPDATE office_mail_outbox SET status='pending_approval' WHERE id=? AND status='failed'", [id])
  else if (!canTransition(row.status, 'approved'))
    throw createError({ statusCode: 409, statusMessage: `cannot_approve_from_${row.status}` })
  const [r] = await db().execute(
    "UPDATE office_mail_outbox SET status='approved', approved_by=?, approved_at=NOW() WHERE id=? AND status='pending_approval'",
    [u.id, id]) as any
  if (!r.affectedRows) throw createError({ statusCode: 409, statusMessage: 'already_decided' })
  await audit(db(), u.id, 'office_mail_outbox_approved', 'office_mail_outbox', String(id), '')
  const result = await sendApprovedOutbox(id)
  return { approved_by: u.id, ...result }
})
