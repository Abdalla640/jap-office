// Outgoing mail through the office SMTP account (env configured). When SMTP is not configured the send is skipped and reported, never faked.
import nodemailer from 'nodemailer'
export async function sendMail(opts: { to: string, subject: string, text: string, attachments?: { filename: string, content: string }[] }): Promise<{ ok: boolean, error?: string }> {
  const env = process.env
  if (!env.SMTP_HOST || !env.SMTP_USER || !env.SMTP_PASS) return { ok: false, error: 'smtp_not_configured' }
  try {
    const t = nodemailer.createTransport({ host: env.SMTP_HOST, port: +(env.SMTP_PORT || 465), secure: +(env.SMTP_PORT || 465) === 465, auth: { user: env.SMTP_USER, pass: env.SMTP_PASS } })
    await t.sendMail({ from: env.SMTP_FROM || env.SMTP_USER, to: opts.to, subject: opts.subject, text: opts.text, attachments: opts.attachments })
    return { ok: true }
  } catch (e: any) { return { ok: false, error: String(e?.message || e).slice(0, 300) } }
}
