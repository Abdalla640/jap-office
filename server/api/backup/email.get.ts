// Monthly backup email status for Settings > Backup: last attempt and next due.
export default defineEventHandler(async (event) => {
  await requireUser(event)
  const [rows] = await db().query('SELECT to_email, subject, status, error, sent_at FROM backup_emails ORDER BY id DESC LIMIT 1') as any
  return { last: rows[0] || null, nextDue: nextMonthlyDue().toISOString(), to: process.env.BACKUP_EMAIL_TO || 'office@japalace.com', smtp: !!(process.env.SMTP_HOST && process.env.SMTP_USER && process.env.SMTP_PASS) }
})
