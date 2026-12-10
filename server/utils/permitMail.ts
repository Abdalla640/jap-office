// Read-only mailbox poll for approved entry-permit emails. IMAP read-only: nothing is sent, flagged or moved.
import { ImapFlow } from 'imapflow'
import { simpleParser } from 'mailparser'
const SENDER = 'no-reply@dnrd.ae'
export const isApprovedPermitSubject = (s: string) => /entry permit request has been approved/i.test(s) && !/cancel/i.test(s)
// Sender must really be DNRD: the receiving server's own check (Authentication-Results) has to pass for dnrd.ae.
export function senderVerified(from: string, authResults: string): boolean {
  if (from.toLowerCase() !== SENDER) return false
  const a = authResults.toLowerCase()
  return /dkim=pass[^;]*dnrd\.ae/.test(a) || /spf=pass[^;]*dnrd\.ae/.test(a) || /dmarc=pass[^;]*dnrd\.ae/.test(a)
}
export function mailConfigured() { const e = process.env; return !!(e.IMAP_USER && e.IMAP_PASSWORD) }
export async function pollPermitMail(days = 30): Promise<{ checked: number, created: number, duplicates: number, skipped: number }> {
  const e = process.env
  const out = { checked: 0, created: 0, duplicates: 0, skipped: 0 }
  const client = new ImapFlow({ host: e.IMAP_HOST || 'imap.gmail.com', port: +(e.IMAP_PORT || 993), secure: true, auth: { user: e.IMAP_USER!, pass: e.IMAP_PASSWORD! }, logger: false })
  await client.connect()
  try {
    const lock = await client.getMailboxLock('INBOX', { readOnly: true })
    try {
      const since = new Date(Date.now() - days * 86400000)
      const uids = (await client.search({ from: SENDER, since }, { uid: true })) || []
      for (const uid of uids) {
        const msg = await client.fetchOne(String(uid), { source: true, envelope: true }, { uid: true })
        if (!msg || !msg.source) continue
        out.checked++
        const mail = await simpleParser(msg.source)
        const subject = mail.subject || ''
        if (!isApprovedPermitSubject(subject)) { out.skipped++; continue }
        const from = mail.from?.value?.[0]?.address || ''
        const auth = String(mail.headers.get('authentication-results') || '')
        const mid = mail.messageId || `uid-${uid}`
        const pdfs = (mail.attachments || []).filter(a => /pdf/i.test(a.contentType) || /\.pdf$/i.test(a.filename || ''))
        const pool = db()
        if (!senderVerified(from, auth)) {
          const ref = `${mid}#unverified`
          const [seen] = await pool.execute('SELECT 1 FROM permit_imports WHERE ref=?', [ref]) as any
          if (!seen.length) {
            await pool.execute("INSERT INTO permit_imports (ref,status) VALUES (?,'unverified')", [ref])
            await pool.execute('INSERT INTO office_notices (kind,title_ar,title_en,body_ar,body_en) VALUES (?,?,?,?,?)', ['permit_unverified', 'إيميل تصريح دخول لم يُتحقق من مرسله', 'Entry-permit email with an unverified sender', 'وصل إيميل بعنوان تصريح دخول معتمد لكن فحص المرسل لم ينجح، فلم يُنشأ أي ملف. المطلوب من المكتب: المراجعة اليدوية.', 'An email titled as an approved entry permit arrived but its sender check did not pass, so no file was created. Needed from the office: manual review.'])
          }
          out.skipped++; continue
        }
        if (!pdfs.length) {
          const ref = `${mid}#nopdf`
          const [seen] = await pool.execute('SELECT 1 FROM permit_imports WHERE ref=?', [ref]) as any
          if (!seen.length) {
            await pool.execute("INSERT INTO permit_imports (ref,status) VALUES (?,'nopdf')", [ref])
            await pool.execute('INSERT INTO office_notices (kind,title_ar,title_en,body_ar,body_en) VALUES (?,?,?,?,?)', ['permit_unreadable', 'إيميل تصريح دخول بدون ملف PDF', 'Entry-permit email without a PDF', 'وصل إيميل تصريح دخول معتمد بدون مرفق PDF. لم يُنشأ ملف. المطلوب من المكتب: المراجعة اليدوية.', 'An approved entry-permit email arrived with no PDF attached. No file was created. Needed from the office: manual review.'])
          }
          out.skipped++; continue
        }
        for (let i = 0; i < pdfs.length; i++) {
          const r = await importPermitPdf(pdfs[i]!.content, `${mid}#${i}`)
          if (r.status === 'created') out.created++
          else if (r.status === 'duplicate') out.duplicates++
        }
      }
    } finally { lock.release() }
  } finally { await client.logout().catch(() => {}) }
  return out
}
