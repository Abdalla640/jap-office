// Prepare an outgoing message (office only). It lands as pending_approval;
// nothing sends until a named approver approves it (outbox/[id]/approve).
import { createHash } from 'node:crypto'

export default defineEventHandler(async (event) => {
  const u = await requireUser(event, 'office')
  const body = await readBody(event).catch(() => ({})) as any
  const to = String(body?.to_email || '').trim().toLowerCase()
  const subject = String(body?.subject || '').trim().slice(0, 500)
  const text = String(body?.body || '').slice(0, 20000)
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(to) || !subject || !text)
    throw createError({ statusCode: 400, statusMessage: 'to_subject_body_required' })
  const idem = createHash('sha256').update(`${u.id}|${to}|${subject}|${text}|${Date.now()}`).digest('hex')
  const [r] = await db().execute(
    `INSERT INTO office_mail_outbox (status, to_email, subject, body, prepared_by, idempotency_key)
     VALUES ('pending_approval',?,?,?,?,?)`, [to, subject, text, u.id, idem]) as any
  await audit(db(), u.id, 'office_mail_outbox_prepared', 'office_mail_outbox', String(r.insertId), `to=${to}`)
  return { ok: true, id: Number(r.insertId), status: 'pending_approval' }
})
