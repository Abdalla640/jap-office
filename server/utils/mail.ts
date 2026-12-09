// Outgoing mail through the office SMTP account (env configured). When SMTP is not configured the send is skipped and reported, never faked.
// STANDING RULE (his 10:14 instruction): emails the system would send to the office are NOT sent — they are filed
// as documents in the HR documents section (hr_documents table) instead, until he explicitly re-enables sending.
import nodemailer from 'nodemailer'
export async function sendMail(opts: { to: string, subject: string, text: string, attachments?: { filename: string, content: string }[] }): Promise<{ ok: boolean, error?: string }> {
  const env = process.env
  if (env.JAP_ALLOW_OFFICE_EMAIL !== '1') return { ok: false, error: 'sending_disabled_filed_to_hr_documents' }
  if (!env.SMTP_HOST || !env.SMTP_USER || !env.SMTP_PASS) return { ok: false, error: 'smtp_not_configured' }
  try {
    const t = nodemailer.createTransport({ host: env.SMTP_HOST, port: +(env.SMTP_PORT || 465), secure: +(env.SMTP_PORT || 465) === 465, auth: { user: env.SMTP_USER, pass: env.SMTP_PASS } })
    await t.sendMail({ from: env.SMTP_FROM || env.SMTP_USER, to: opts.to, subject: opts.subject, text: opts.text, attachments: opts.attachments })
    return { ok: true }
  } catch (e: any) { return { ok: false, error: String(e?.message || e).slice(0, 300) } }
}
// File an office-bound email into the HR documents section instead of sending it.
export async function fileOfficeEmail(db: any, opts: { to: string, subject: string, text: string, kind?: string, attachments?: { filename: string, content: string }[] }): Promise<void> {
  const att = opts.attachments?.[0]
  await db.query('INSERT INTO hr_documents (kind,to_email,subject,body,attachment_name,attachment_content) VALUES (?,?,?,?,?,?)',
    [opts.kind || 'email', opts.to, opts.subject, opts.text, att ? att.filename : '', att ? att.content : null])
}
