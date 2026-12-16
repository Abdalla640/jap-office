// Office-mail outbox sender. A message is sent ONLY when all of these hold:
// status='approved' with a named approver + approval time (canSend), both
// send env gates on, and the separate gmail.send grant consented for
// office@japalace.com. Every attempt is recorded on the row (sent log:
// approver, times, gmail ids, last error) and audited. No auto-send path.
import { canSend } from '../../shared/mailPipeline'
import { officeMailAccessToken, officeMailAccount } from './officeMailOAuth'

const b64url = (s: string) => Buffer.from(s, 'utf8').toString('base64url')
function mimeMessage(row: any) {
  const subject = `=?UTF-8?B?${Buffer.from(String(row.subject), 'utf8').toString('base64')}?=`
  return [
    `From: ${officeMailAccount}`,
    `To: ${row.to_email}`,
    `Subject: ${subject}`,
    'MIME-Version: 1.0',
    'Content-Type: text/plain; charset=UTF-8',
    'Content-Transfer-Encoding: base64',
    '',
    Buffer.from(String(row.body), 'utf8').toString('base64').replace(/(.{76})/g, '$1\r\n'),
  ].join('\r\n')
}

export async function sendApprovedOutbox(id: number): Promise<{ ok: boolean, status: string, error?: string }> {
  const [[row]] = await db().query('SELECT * FROM office_mail_outbox WHERE id=?', [id]) as any
  if (!row) return { ok: false, status: 'not_found' }
  if (!canSend(row, process.env)) return { ok: false, status: row.status, error: 'not_approved_or_send_gates_off' }
  const [claim] = await db().execute(
    "UPDATE office_mail_outbox SET status='sending' WHERE id=? AND status='approved'", [id]) as any
  if (!claim.affectedRows) return { ok: false, status: 'already_claimed' }
  try {
    const token = await officeMailAccessToken('send')
    const profileRes = await fetch('https://gmail.googleapis.com/gmail/v1/users/me/profile', {
      headers: { authorization: `Bearer ${token}` }, redirect: 'error', signal: AbortSignal.timeout(12000),
    })
    const profile = profileRes.ok ? await profileRes.json() as any : null
    if (profile?.emailAddress?.toLowerCase() !== officeMailAccount) throw new Error('send grant belongs to a different mailbox')
    const res = await fetch('https://gmail.googleapis.com/gmail/v1/users/me/messages/send', {
      method: 'POST', redirect: 'error', signal: AbortSignal.timeout(20000),
      headers: { authorization: `Bearer ${token}`, 'content-type': 'application/json' },
      body: JSON.stringify({ raw: b64url(mimeMessage(row)) }),
    })
    if (!res.ok) throw new Error(`Gmail send failed (${res.status})`)
    const sent = await res.json() as { id?: string, threadId?: string }
    await db().execute(
      "UPDATE office_mail_outbox SET status='sent', sent_at=NOW(), gmail_message_id=?, gmail_thread_id=?, last_error=NULL WHERE id=?",
      [sent.id || null, sent.threadId || null, id])
    await audit(db(), row.approved_by, 'office_mail_sent', 'office_mail_outbox', String(id),
      `to=${row.to_email} gmail=${sent.id || ''}`)
    return { ok: true, status: 'sent' }
  } catch (err) {
    const msg = String((err as Error)?.message || 'send_failed').slice(0, 500)
    await db().execute(
      "UPDATE office_mail_outbox SET status='failed', last_error=? WHERE id=?", [msg, id])
    await audit(db(), row.approved_by, 'office_mail_send_failed', 'office_mail_outbox', String(id), msg.slice(0, 200))
    return { ok: false, status: 'failed', error: msg }
  }
}
