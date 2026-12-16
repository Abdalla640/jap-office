// Office-mail automation worker (Abdullah's rule): everything arriving at
// the office mailbox is downloaded and filed to the correct employee
// automatically; anything uncertain goes to the review queue.
// Gates (all default OFF, separate switches):
//   JAP_OFFICE_MAIL_ENABLE=1       read the mailbox (observation: all review)
//   JAP_OFFICE_MAIL_FILE_ENABLE=1  also auto-file gate-confirmed attachments
// Sending is NOT here (outbox + approval, separate grant).
// Receiving sources, same pipeline either way:
//   1. Preferred: intake@codeixi.com over IMAP/TLS — Gmail forwards a copy
//      of new office mail there (original kept), no Google Cloud/OAuth/2SV.
//   2. Fallback: direct Gmail read grant (office_gmail_grant) when no
//      intake IMAP is configured. Never both in one poll (no duplicates).
import { simpleParser } from 'mailparser'
import { createHash } from 'node:crypto'
import { execFile } from 'node:child_process'
import { mkdtemp, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { promisify } from 'node:util'
import { officeMailAccount, officeMailAccessToken, officeMailOAuthConfig } from './officeMailOAuth'
import { classifyAttachment, decideFiling, dedupeDecision, extractIdentifiers, intakeImapConfig, mailFileEnabled, mailReadEnabled, nameKey } from '../../shared/mailPipeline'
import { EXT_FOR_MIME, privateFilePut, privateStorageConfigured, sniffMime } from './privateFiles'
import { pollIntakeImap } from './intakeImap'

const run = promisify(execFile)
const digest = (v: string | Buffer) => createHash('sha256').update(v).digest('hex')
const account = () => officeMailAccount
const cutoff = () => process.env.JAP_OFFICE_MAIL_START_UTC || process.env.OFFICE_MAIL_START_UTC || ''
export function officeMailSource(): 'imap' | 'gmail' | 'none' {
  if (intakeImapConfig(process.env)) return 'imap'
  if (officeMailOAuthConfig()) return 'gmail'
  return 'none'
}
export function officeMailPipelineConfigured() {
  return mailReadEnabled(process.env) && officeMailSource() !== 'none' &&
    /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}Z$/.test(cutoff()) && privateStorageConfigured()
}

const accessToken = () => officeMailAccessToken('read')

async function pdfText(data: Buffer): Promise<string> {
  const dir = await mkdtemp(join(tmpdir(), 'jap-mail-'))
  try {
    const path = join(dir, 'a.pdf')
    await writeFile(path, data)
    const { stdout } = await run('pdftotext', ['-layout', '-f', '1', '-l', '3', path, '-'],
      { timeout: 8000, maxBuffer: 300_000 })
    return stdout
  } catch { return '' } finally { await rm(dir, { recursive: true, force: true }).catch(() => {}) }
}

const notice = (conn: any, kind: string, ar: string, en: string, fileNo?: string) => conn.execute(
  'INSERT INTO office_notices (kind,title_ar,title_en,body_ar,body_en,link,file_no) VALUES (?,?,?,?,?,?,?)',
  [kind, ar, en, '', '', fileNo ? `/employees/${encodeURIComponent(fileNo)}` : '/office-mail-review', fileNo ?? null])

async function findCandidates(ids: ReturnType<typeof extractIdentifiers>, haystack: string) {
  const byFile = new Map<string, { file_no: string, name_en: string, name_ar: string, matchedBy: string[] }>()
  const add = (rows: any[], how: string) => {
    for (const r of rows) {
      const cur: { file_no: string, name_en: string, name_ar: string, matchedBy: string[] } = byFile.get(String(r.file_no)) ||
        { file_no: String(r.file_no), name_en: r.name_en || '', name_ar: r.name_ar || '', matchedBy: [] }
      if (!cur.matchedBy.includes(how)) cur.matchedBy.push(how)
      byFile.set(cur.file_no, cur)
    }
  }
  const cols = 'file_no, name_en, name_ar'
  for (const v of ids.fileNos) add((await db().query(`SELECT ${cols} FROM employees WHERE file_no=?`, [v]) as any)[0], 'file_no')
  for (const v of ids.passports)
    add((await db().query(`SELECT ${cols} FROM employees WHERE UPPER(REPLACE(passport_no,' ',''))=?`, [v]) as any)[0], 'passport')
  for (const v of ids.residenceFileNos)
    add((await db().query(`SELECT ${cols} FROM employees WHERE residence_file_no=?`, [v]) as any)[0], 'residence_file_no')
  for (const v of ids.emiratesIds)
    add((await db().query(`SELECT ${cols} FROM employees WHERE REPLACE(emirates_id_no,'-','')=?`, [v]) as any)[0], 'emirates_id')
  // Exact full-name appearance in subject/filename/text (additive docs only;
  // the gate refuses name-only replacement of residence/passport/EID/...).
  const hayKey = ` ${nameKey(haystack)} `
  const [emps] = await db().query(`SELECT ${cols} FROM employees WHERE name_en<>''`) as any
  let extractedName = ''
  for (const e of emps) {
    const k = nameKey(e.name_en)
    if (k.length >= 8 && hayKey.includes(` ${k} `)) { add([e], 'exact_name'); extractedName = e.name_en }
  }
  return { candidates: [...byFile.values()], extractedName: byFile.size === 1 ? extractedName : '' }
}

const DOC_KIND: Record<string, string> = {
  residence: 'residence', eid_front: 'eid_front', passport: 'passport',
  insurance: 'insurance', contract: 'contract', licence: 'licence',
  medical: 'other', payslip: 'payslip', other: 'other',
}

async function fileAttachment(conn: any, a: any, decision: any, data: Buffer, mail: { subject: string, from: string, date: Date }) {
  if (decision.action === 'file_payroll_archive') {
    const month = (mail.subject.match(/(20\d{2})[-/](0[1-9]|1[0-2])/) || [])
    const yyyymm = month[1] ? `${month[1]}-${month[2]}` : mail.date.toISOString().slice(0, 7)
    const [r] = await conn.execute(
      `INSERT IGNORE INTO payroll_archive_files
         (month, channel, status, filename, mime, size, sha256, email_date, note, data)
       VALUES (?, '', 'final', ?, ?, ?, ?, ?, 'office-mail automation', ?)`,
      [yyyymm, a.original_name.slice(0, 255), a.mime, data.length, a.sha256,
       mail.date.toISOString().slice(0, 10), data]) as any
    if (!r.affectedRows) {
      const [[old]] = await conn.query('SELECT id FROM payroll_archive_files WHERE sha256=?', [a.sha256])
      return { table: 'payroll_archive_files', id: old ? Number(old.id) : null }
    }
    return { table: 'payroll_archive_files', id: Number(r.insertId) }
  }
  if (decision.action === 'file_hr_documents') {
    const [r] = await conn.execute(
      `INSERT INTO hr_documents (kind, to_email, subject, body, attachment_name) VALUES ('email_attachment',?,?,?,?)`,
      [mail.from, mail.subject, `storage_key=${a.storage_key} sha256=${a.sha256}`, a.original_name]) as any
    return { table: 'hr_documents', id: Number(r.insertId) }
  }
  const fileNo = decision.file_no as string
  if (a.kind === 'ticket') return null // parked: stays in review quarantine
  const kind = DOC_KIND[a.kind] || 'other'
  if (data.length > 15_000_000) return null // too large for document blob: review
  if (kind !== 'other') {
    await conn.execute(
      `UPDATE employee_documents SET deleted_at=NOW() WHERE file_no=? AND kind=? AND page_no=1 AND deleted_at IS NULL`,
      [fileNo, kind])
    const [r] = await conn.execute(
      `INSERT INTO employee_documents (file_no, kind, mime, data, page_no, storage) VALUES (?,?,?,?,1,'db')`,
      [fileNo, kind, a.mime, data]) as any
    return { table: 'employee_documents', id: Number(r.insertId) }
  }
  const [[mx]] = await conn.query(
    `SELECT COALESCE(MAX(page_no),0) m FROM employee_documents WHERE file_no=? AND kind='other' AND deleted_at IS NULL`,
    [fileNo]) as any
  const [r] = await conn.execute(
    `INSERT INTO employee_documents (file_no, kind, mime, data, page_no, storage) VALUES (?, 'other', ?, ?, ?, 'db')`,
    [fileNo, a.mime, data, Number(mx.m) + 1]) as any
  return { table: 'employee_documents', id: Number(r.insertId) }
}

type MailStats = { seen: number, filed: number, review: number, duplicate: number }
const intakeKeyFor = (source: string, dedupeId: string) => digest(`${account()}|${source}|${dedupeId}`)

// One shared path for both sources: quarantine by fingerprint, classify,
// match gate, observation mode until the filing gate opens, tickets parked
// in review. `trustedSender` is Gmail-only: a forwarded copy's auth headers
// can be spoofed by mailing the intake box directly, so IMAP mail never
// earns trust from headers alone.
async function processMail(stats: MailStats, input: {
  source: 'gmail' | 'imap', sourceId: string, dedupeId: string,
  received: Date, raw: Buffer | null, oversize?: boolean,
}) {
  const intakeKey = intakeKeyFor(input.source, input.dedupeId)
  const mail = input.raw
    ? await simpleParser(input.raw, { skipImageLinks: true })
    : null
  const from = mail?.from?.value?.[0]?.address || ''
  const subject = mail?.subject || ''
  const auth = mail?.headerLines.find(h => h.key === 'authentication-results')?.line || ''
  const dmarcPass = /dmarc=pass/i.test(auth)
  const trustedSender = input.source === 'gmail' && dmarcPass &&
    /(gdrfa|dnrd|icp\.gov|dubaihealth|mohre|insurance|@japalace\.com$)/i.test(from)
  const [ins] = await db().execute(
    `INSERT IGNORE INTO office_mail_intake
       (intake_key, gmail_message_id, from_email, subject, received_at, dmarc_pass, status)
     VALUES (?,?,?,?,?,?, 'processing')`,
    [intakeKey, input.sourceId.slice(0, 128), from, subject.slice(0, 500),
     input.received.toISOString().slice(0, 19).replace('T', ' '), dmarcPass ? 1 : 0]) as any
  if (!ins.affectedRows) { stats.duplicate++; return }
  const intakeId = Number(ins.insertId)
  stats.seen++
  let anyReview = !!input.oversize
  if (input.oversize) {
    const conn = await db().getConnection()
    try { await notice(conn, 'office_mail_review', 'رسالة إيميل كبيرة تحتاج مراجعة', 'Oversize email needs review') }
    finally { conn.release() }
    stats.review++
  }
  for (const att of mail?.attachments || []) {
    const data: Buffer = att.content
    if (!data?.length || data.length > 25_000_000) { anyReview = true; continue }
    const sha = digest(data)
    const mime = sniffMime(data)
    const ext = EXT_FOR_MIME[mime] || '.bin'
    const storageKey = `mail-quarantine/${sha.slice(0, 2)}/${sha}${ext}`
    if (!(await privateFilePut(storageKey, data, mime))) { anyReview = true; continue }
    const text = mime === 'application/pdf' ? await pdfText(data) : ''
    const classification = classifyAttachment({ from, subject, filename: att.filename || '', text })
    const ids = extractIdentifiers({ subject, filename: att.filename || '', text })
    const { candidates, extractedName } = await findCandidates(ids, `${subject}\n${att.filename || ''}\n${text.slice(0, 20000)}`)
    let decision: any = decideFiling({ classification, candidates, extractedName, trustedSender })
    const [existing] = await db().query(
      `SELECT sha256, file_no, kind FROM office_mail_attachments
        WHERE sha256=? AND status='filed'`, [sha]) as any
    if (decision.action === 'file_employee') {
      const dd: any = dedupeDecision({ sha256: sha, file_no: decision.file_no, kind: classification.kind, existing })
      if (dd.action === 'duplicate_skip') decision = { action: 'duplicate', reason: 'same_file_same_employee' }
      else if (dd.action === 'review') decision = { action: 'review', reason: dd.reason }
    }
    // Observation mode: until the filing gate opens, everything reviews.
    if (!mailFileEnabled(process.env) && decision.action !== 'duplicate')
      decision = { action: 'review', reason: `observation:${decision.action}:${decision.reason}` }
    const attRow = {
      sha256: sha, storage_key: storageKey, mime, size_bytes: data.length,
      original_name: (att.filename || 'attachment').slice(0, 255), kind: classification.kind,
    }
    const conn = await db().getConnection()
    try {
      await conn.beginTransaction()
      const [ar] = await conn.execute(
        `INSERT IGNORE INTO office_mail_attachments
           (intake_id, attachment_key, sha256, original_name, mime, size_bytes, storage_key,
            kind, destination, file_no, match_evidence, review_reason, status)
         VALUES (?,?,?,?,?,?,?,?,?,?,?,?, 'quarantine')`,
        [intakeId, digest(`${account()}|${input.sourceId}|${sha}`), sha, attRow.original_name, mime,
         data.length, storageKey, classification.kind, classification.destination,
         decision.action === 'file_employee' ? decision.file_no : null,
         decision.reason, decision.action === 'review' ? decision.reason : null]) as any
      if (!ar.affectedRows) { await conn.commit(); stats.duplicate++; continue }
      const attId = Number(ar.insertId)
      if (decision.action === 'duplicate') {
        await conn.execute(`UPDATE office_mail_attachments SET status='duplicate' WHERE id=?`, [attId])
        stats.duplicate++
      } else if (decision.action === 'review') {
        await conn.execute(`UPDATE office_mail_attachments SET status='review' WHERE id=?`, [attId])
        await notice(conn, 'office_mail_review', 'مرفق إيميل يحتاج مراجعة', 'Email attachment needs review')
        anyReview = true; stats.review++
      } else {
        const filed = await fileAttachment(conn, attRow, decision, data,
          { subject, from, date: input.received })
        if (!filed) {
          await conn.execute(
            `UPDATE office_mail_attachments SET status='review', review_reason='too_large_for_document' WHERE id=?`, [attId])
          anyReview = true; stats.review++
        } else {
          await conn.execute(
            `UPDATE office_mail_attachments SET status='filed', filed_table=?, filed_id=? WHERE id=?`,
            [filed.table, filed.id, attId])
          await notice(conn, 'office_mail_filed', 'تم حفظ مرفق إيميل تلقائيًا', 'Email attachment filed automatically',
            decision.action === 'file_employee' ? decision.file_no : undefined)
          await audit(conn, null, 'office_mail_auto_filed', filed.table, String(filed.id ?? ''), decision.reason)
          stats.filed++
        }
      }
      await conn.commit()
    } catch (err) {
      await conn.rollback().catch(() => {})
      await db().execute(
        `UPDATE office_mail_attachments SET status='failed', review_reason=? WHERE intake_id=? AND sha256=?`,
        [String((err as Error)?.message || 'failed').slice(0, 120), intakeId, sha]).catch(() => {})
      anyReview = true
    } finally { conn.release() }
  }
  await db().execute('UPDATE office_mail_intake SET status=? WHERE id=?',
    [anyReview ? 'review' : 'done', intakeId])
}

export async function pollOfficeMailPipeline() {
  if (!officeMailPipelineConfigured()) return { skipped: true }
  const start = Date.parse(cutoff())
  const stats: MailStats = { seen: 0, filed: 0, review: 0, duplicate: 0 }
  if (officeMailSource() === 'imap') {
    await pollIntakeImap(new Date(start),
      async (dedupeId) => {
        const [[seen]] = await db().query(
          'SELECT id FROM office_mail_intake WHERE intake_key=?',
          [intakeKeyFor('imap', dedupeId)]) as any
        return !!seen
      },
      async (msg) => processMail(stats, {
        source: 'imap', sourceId: msg.sourceId, dedupeId: msg.dedupeId,
        received: msg.received, raw: msg.raw, oversize: msg.oversize,
      }))
    return stats
  }
  const token = await accessToken()
  const request = async <T>(path: string, params?: URLSearchParams): Promise<T> => {
    const url = new URL(`https://gmail.googleapis.com/gmail/v1/users/me/${path}`)
    if (params) url.search = params.toString()
    const res = await fetch(url, { headers: { authorization: `Bearer ${token}` }, redirect: 'error', signal: AbortSignal.timeout(15000) })
    if (!res.ok) throw new Error(`Gmail read failed (${res.status})`)
    return await res.json() as T
  }
  const profile = await request<{ emailAddress?: string }>('profile')
  if (profile.emailAddress?.toLowerCase() !== account()) throw new Error('Gmail grant belongs to a different mailbox')
  const labelId = process.env.JAP_OFFICE_MAIL_LABEL_ID || '' // direct office inbox: unset
  let pageToken: string | undefined
  do {
    const params = new URLSearchParams({ q: `in:inbox after:${Math.floor(start / 1000) - 1}`, maxResults: '50' })
    if (labelId) params.set('labelIds', labelId)
    if (pageToken) params.set('pageToken', pageToken)
    const listed = await request<{ messages?: { id: string }[], nextPageToken?: string }>('messages', params)
    for (const entry of listed.messages || []) {
      if (!/^[a-zA-Z0-9_-]{1,128}$/.test(entry.id)) continue
      const [[seen]] = await db().query('SELECT id FROM office_mail_intake WHERE intake_key=?',
        [intakeKeyFor('gmail', entry.id)]) as any
      if (seen) continue
      const msg = await request<{ raw?: string, internalDate?: string }>(
        `messages/${encodeURIComponent(entry.id)}`, new URLSearchParams({ format: 'raw' }))
      const received = msg.internalDate ? new Date(Number(msg.internalDate)) : new Date()
      if (!msg.raw || received.getTime() < start) continue
      await processMail(stats, {
        source: 'gmail', sourceId: entry.id, dedupeId: entry.id,
        received, raw: Buffer.from(msg.raw, 'base64url'),
      })
    }
    pageToken = listed.nextPageToken
  } while (pageToken)
  return stats
}
