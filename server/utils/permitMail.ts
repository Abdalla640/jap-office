// Read-only office mailbox intake. This code cannot send mail or open URLs found in messages.
import { simpleParser } from 'mailparser'
import { createHash } from 'node:crypto'
import { officeMailAccount, officeMailLabel, officeMailOAuthConfig, openOfficeMailToken, officeMailScope } from "./officeMailOAuth"
import { MEDICAL, PERMIT, medicalSubject, approvedPermitSubject, senderVerified, parseApprovalMail, parseMedicalCertificate, medicalEmailName, passportKey, englishNameKey } from '../../shared/officeMailRules'

const digest = (value: string | Buffer) => createHash('sha256').update(value).digest('hex')
const notice = (conn: any, kind: string, ar: string, en: string, bodyAr: string, bodyEn: string, fileNo?: string) => conn.execute(
  'INSERT INTO office_notices (kind,title_ar,title_en,body_ar,body_en,link,file_no) VALUES (?,?,?,?,?,?,?)',
  [kind, ar, en, bodyAr, bodyEn, fileNo ? `/employees/${encodeURIComponent(fileNo)}?d=4&tab=docs` : '', fileNo ?? null])
async function transaction<T>(work: (conn: any) => Promise<T>): Promise<T> {
  const conn = await db().getConnection()
  try { await conn.beginTransaction(); const result = await work(conn); await conn.commit(); return result }
  catch (err) { await conn.rollback().catch(() => {}); throw err } finally { conn.release() }
}

export async function recordPermitApproval(sourceId: string, text: string, html: string) {
  const { appNo, linkOk } = parseApprovalMail(text, html)
  return transaction(async conn => {
    const [fresh] = await conn.execute("INSERT IGNORE INTO permit_imports (ref,permit_no,status) VALUES (?,?,'link_seen')", [`mail-${sourceId}`, appNo])
    if (!fresh.affectedRows) return 'repeat'
    if (!appNo || !linkOk) {
      await notice(conn, 'permit_review', 'إيميل تصريح دخول يحتاج مراجعة', 'Entry-permit email needs review', 'رقم الطلب أو شكل رابط التحميل غير مطابق. لم يُفتح أي رابط ولم يُنشأ ملف.', 'The application number or download link does not match the expected format. No link was opened and no file was created.')
      return 'review'
    }
    const [pending] = await conn.execute("INSERT IGNORE INTO permit_imports (ref,permit_no,status) VALUES (?,?,'pending_download')", [`app-${appNo}`, appNo])
    if (pending.affectedRows) {
      await notice(conn, 'permit_pending', `تصريح معتمد برقم طلب ${appNo} في انتظار التحميل`, `Approved permit, application ${appNo}, waiting for download`, 'لم يُفتح الرابط ولم يُنشأ ملف.', 'The link was not opened and no file was created.')
      return 'pending'
    }
    const [[known]] = await conn.execute('SELECT file_no,status FROM permit_imports WHERE ref=?', [`app-${appNo}`])
    if (known?.status === 'created') {
      await notice(conn, 'permit_duplicate', `تصريح معتمد لطلب مسجل مسبقًا (${appNo})`, `Approved permit already on file (${appNo})`, 'لم يُفتح الرابط ولم يُنشأ ملف جديد.', 'The link was not opened and no new file was created.', known.file_no || undefined)
      return 'duplicate'
    }
    return 'repeat'
  })
}

async function recordReview(sourceId: string, kind: string, titleAr: string, titleEn: string, bodyAr: string, bodyEn: string) {
  return transaction(async conn => {
    const [fresh] = await conn.execute(`INSERT IGNORE INTO employee_mail_intake (source_key,category,status) VALUES (?,?,'review')`, [sourceId, kind])
    if (fresh.affectedRows) await notice(conn, `${kind}_review`, titleAr, titleEn, bodyAr, bodyEn)
    return fresh.affectedRows ? 'review' : 'repeat'
  })
}
export async function recordMedicalMail(sourceId: string, input: { from: string, subject: string, date: Date, text: string, certificates: Buffer[] }) {
  const review = () => recordReview(sourceId, 'medical', 'إيميل فحص طبي يحتاج مراجعة', 'Medical email needs review', 'لم يُحفظ الإيميل في ملف موظف. راجع رسالة الفحص الطبي في بريد المكتب.', 'No image was filed. Check the medical email in the office mailbox.')
  const [[seen]] = await db().query('SELECT 1 FROM employee_mail_intake WHERE source_key=?', [sourceId]) as any
  if (seen) return 'repeat'
  if (input.certificates.length !== 1) return review()
  const { medicalCertificateText, screenshotMedicalEmail } = await import('./medicalMail')
  const certificate = parseMedicalCertificate(await medicalCertificateText(input.certificates[0]!))
  if (!certificate || medicalEmailName(input.text) !== certificate.name) return review()
  const [rows] = await db().query("SELECT file_no,name_en,passport_no FROM employees WHERE passport_no IS NOT NULL AND passport_no<>''") as any
  const candidates = rows.filter((r: any) => passportKey(r.passport_no) === certificate.passport)
  if (candidates.length !== 1 || englishNameKey(candidates[0].name_en || '') !== certificate.name) return review()
  let shot: Buffer | null
  try { shot = await screenshotMedicalEmail(input) } catch { return review() }
  if (!shot) return review()
  const fileNo = String(candidates[0].file_no)
  return transaction(async conn => {
    const [[current]] = await conn.query('SELECT file_no,name_en,passport_no FROM employees WHERE file_no=? FOR UPDATE', [fileNo])
    if (!current || passportKey(current.passport_no || '') !== certificate.passport || englishNameKey(current.name_en || '') !== certificate.name) {
      const [fresh] = await conn.execute("INSERT IGNORE INTO employee_mail_intake (source_key,category,status) VALUES (?,'medical','review')", [sourceId])
      if (fresh.affectedRows) await notice(conn, 'medical_review', 'إيميل فحص طبي يحتاج مراجعة', 'Medical email needs review', 'تغيرت بيانات ملف الموظف قبل الإرفاق. لم يُحفظ الإيميل.', 'Employee details changed before filing. No image was filed.')
      return fresh.affectedRows ? 'review' : 'repeat'
    }
    const received = input.date.toISOString().slice(0,19).replace('T',' ')
    const [fresh] = await conn.execute("INSERT IGNORE INTO employee_mail_intake (source_key,category,status,file_no,received_utc,attachment) VALUES (?,'medical','filed',?,?,?)", [sourceId, fileNo, received, shot])
    if (!fresh.affectedRows) return 'repeat'
    await notice(conn, 'medical_filed', 'تم حفظ إيميل الفحص الطبي', 'Medical email filed', 'حُفظت صورة بيانات الإيميل في مستندات الموظف.', 'An image of the email was saved under the employee’s documents.', fileNo)
    await audit(conn, null, 'medical_email_filed', 'employee', fileNo)
    return 'filed'
  })
}

// Gmail API only. The app password cannot be used to enable this worker.
const scope = officeMailScope
const account = officeMailAccount
const startsAt = () => process.env.OFFICE_MAIL_START_UTC || ''
export function mailConfigured() {
  const e = process.env
  return !!(e.OFFICE_MAIL_ENABLE === '1' && officeMailOAuthConfig() && /^Label_[A-Za-z0-9_-]+$/.test(e.OFFICE_MAIL_LABEL_ID || '') && /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}Z$/.test(startsAt()) && Number.isFinite(Date.parse(startsAt())))
}
async function accessToken() {
  const config = officeMailOAuthConfig()
  if (!config) throw new Error('Gmail grant configuration incomplete')
  const [[grant]] = await db().query('SELECT encrypted_refresh_token FROM office_gmail_grant WHERE id=1') as any
  if (!grant) throw new Error('Gmail consent has not been recorded')
  const refresh = openOfficeMailToken(grant.encrypted_refresh_token, config.key, config.id)
  const response = await fetch('https://oauth2.googleapis.com/token', {
    method: 'POST', redirect: 'error', signal: AbortSignal.timeout(12000),
    body: new URLSearchParams({ grant_type: 'refresh_token', client_id: config.id, client_secret: config.secret, refresh_token: refresh, scope }),
  })
  if (!response.ok) throw new Error('Gmail read-only authorization failed')
  const token = await response.json() as { access_token?: string; scope?: string; token_type?: string }
  if (!token.access_token || token.token_type?.toLowerCase() !== 'bearer' || token.scope?.trim() !== scope) throw new Error('Gmail grant is not exactly read-only')
  return token.access_token
}
export async function pollPermitMail() {
  if (!mailConfigured()) return
  const token = await accessToken(), start = Date.parse(startsAt())
  const request = async <T>(path: string, params?: URLSearchParams): Promise<T> => {
    const url = new URL(`https://gmail.googleapis.com/gmail/v1/users/me/${path}`)
    if (params) url.search = params.toString()
    const response = await fetch(url, { headers: { authorization: `Bearer ${token}` }, redirect: 'error', signal: AbortSignal.timeout(12000) })
    if (!response.ok) throw new Error(`Gmail read failed (${response.status})`)
    return await response.json() as T
  }
  const profile = await request<{emailAddress?: string}>('profile')
  if (profile.emailAddress?.toLowerCase() !== account) throw new Error('Gmail grant belongs to a different mailbox')
  const labelId = process.env.OFFICE_MAIL_LABEL_ID!
  const label = await request<{id?: string, name?: string, type?: string}>(`labels/${encodeURIComponent(labelId)}`)
  if (label.id !== labelId || label.name !== officeMailLabel || label.type !== 'user') throw new Error('Approved Gmail label does not match')
  let nextPageToken: string | undefined
  do {
    const params = new URLSearchParams({ q: `in:inbox after:${Math.floor(start / 1000) - 1} {from:${PERMIT} from:${MEDICAL}}`, maxResults: '100', labelIds: labelId })
    if (nextPageToken) params.set('pageToken', nextPageToken)
    const listed = await request<{messages?: {id: string}[], nextPageToken?: string}>('messages', params)
    for (const entry of listed.messages || []) {
      if (!/^[a-zA-Z0-9_-]{1,128}$/.test(entry.id)) continue
      const id = digest(`${account}|gmail|${entry.id}`)
      const [[seen]] = await db().query("SELECT 1 FROM employee_mail_intake WHERE source_key=? UNION ALL SELECT 1 FROM permit_imports WHERE ref=? LIMIT 1", [id, `mail-${id}`]) as any
      if (seen) continue
      const path = `messages/${encodeURIComponent(entry.id)}`
      const meta = await request<{labelIds?: string[], internalDate?: string, sizeEstimate?: number, payload?: {headers?: {name: string, value: string}[]}}>(path, new URLSearchParams([['format', 'metadata'], ['metadataHeaders', 'Subject'], ['metadataHeaders', 'X-Forwarded-For']]))
      if (!meta.labelIds?.includes(labelId)) continue
      const received = meta.internalDate ? new Date(Number(meta.internalDate)) : null
      if (!received || !Number.isFinite(received.getTime()) || received.getTime() < start) continue
      const route = meta.payload?.headers?.find(h => h.name.toLowerCase() === 'x-forwarded-for')?.value || ''
      if (!/(?:^|[\s:])office@japalace\.com(?=[\s,;]|$)/i.test(route)) continue
      const subject = meta.payload?.headers?.find(h => h.name.toLowerCase() === 'subject')?.value || ''
      const kind = approvedPermitSubject(subject) ? 'permit' : medicalSubject(subject) ? 'medical' : ''
      if (!kind) continue
      const review = () => recordReview(id, kind, 'إيميل يحتاج مراجعة', 'Email needs review', 'لم يمكن التحقق من الرسالة ومعالجتها تلقائيًا. راجع بريد المكتب.', 'The message could not be verified and processed automatically. Check the office mailbox.')
      if (!meta.sizeEstimate || meta.sizeEstimate > 6_000_000) { await review(); continue }
      const msg = await request<{raw?: string, labelIds?: string[]}>(path, new URLSearchParams({ format: 'raw' }))
      if (!msg.labelIds?.includes(labelId)) continue
      if (!msg.raw || msg.raw.length > 9_000_000) { await review(); continue }
      const mail = await simpleParser(Buffer.from(msg.raw, 'base64url'), { skipImageLinks: true })
      const expected = kind === 'medical' ? MEDICAL : PERMIT
      const from = mail.from?.value?.length === 1 ? mail.from.value[0]?.address || '' : ''
      const auth = mail.headerLines.find(h => h.key === 'authentication-results')?.line.replace(/^Authentication-Results:\s*/i, '').replace(/\r?\n[\t ]+/g, ' ') || ''
      const forwarded = mail.headerLines.find(h => h.key === 'x-forwarded-for')?.line || ''
      if (!/(?:^|[\s:])office@japalace\.com(?=[\s,;]|$)/i.test(forwarded) || !senderVerified(from, expected, auth)) { await review(); continue }
      if (kind === 'permit') await recordPermitApproval(id, mail.text || '', typeof mail.html === 'string' ? mail.html : '')
      else {
        const certificates = mail.attachments.filter(a => a.contentType === 'application/pdf' || /\.pdf$/i.test(a.filename || '')).map(a => a.content)
        await recordMedicalMail(id, { from, subject, date: received, text: mail.text || '', certificates })
      }
    }
    nextPageToken = listed.nextPageToken
  } while (nextPageToken)
}
