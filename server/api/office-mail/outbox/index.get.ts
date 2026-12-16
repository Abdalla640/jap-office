// Sent log + pending outbox (office only).
export default defineEventHandler(async (event) => {
  await requireUser(event, 'office')
  const [rows] = await db().query(
    `SELECT id, status, to_email, subject, prepared_by, approved_by, approved_at,
            sent_at, gmail_message_id, last_error, created_at
       FROM office_mail_outbox ORDER BY id DESC LIMIT 200`).catch(() => [[]]) as any
  return { items: rows }
})
