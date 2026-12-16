// JAP office-mail pipeline — pure logic (classification, matching gate, dedupe, outbox).
// Rule (Abdullah): everything arriving at the office mailbox is downloaded and
// filed to the correct employee automatically; anything uncertain goes to the
// review queue — never to a guessed employee file. All gates default OFF.
export type MailEnv = Record<string, string | undefined>
export type Classification = { kind: string, destination: string, ambiguous: boolean, alsoMatched?: string[] }
export type Candidate = { file_no: string, name_en?: string, name_ar?: string, matchedBy: string[] }
export const OFFICE_MAILBOX = 'office@japalace.com'

// All gates default OFF. Reading, filing and sending are separate switches so
// each can be enabled/rolled back alone. Sending additionally needs approval.
export const mailReadEnabled = (env: MailEnv = {}) => env.JAP_OFFICE_MAIL_ENABLE === '1'
export const mailFileEnabled = (env: MailEnv = {}) =>
  mailReadEnabled(env) && env.JAP_OFFICE_MAIL_FILE_ENABLE !== '0' // Abdullah approved strong-match auto-archive; tickets stay review
export const mailSendEnabled = (env: MailEnv = {}) =>
  env.JAP_ALLOW_OFFICE_EMAIL === '1' && env.JAP_OFFICE_MAIL_SEND_ENABLE === '1'

// ---- intake mailbox (preferred receiving source) --------------------------
// Gmail forwards a COPY of new office mail to intake@codeixi.com (the
// original stays in the office mailbox) and the site reads that box over
// IMAP/TLS. This needs no Google Cloud project, OAuth consent or 2SV.
// Secrets live on the host only; this validator never returns the password
// to callers that only need status — `configured` is a boolean.
export const INTAKE_MAILBOX = 'intake@codeixi.com'
export type IntakeImapConfig = { host: string, port: number, user: string, mailbox: string }
export function intakeImapConfig(env: MailEnv = {}): IntakeImapConfig | null {
  const host = (env.JAP_INTAKE_IMAP_HOST || '').trim().toLowerCase()
  const user = (env.JAP_INTAKE_IMAP_USER || '').trim().toLowerCase()
  const mailbox = (env.JAP_INTAKE_IMAP_MAILBOX || 'INBOX').trim() || 'INBOX'
  const port = Number(env.JAP_INTAKE_IMAP_PORT || 993)
  if (!/^[a-z0-9]([a-z0-9-]*[a-z0-9])?(\.[a-z0-9]([a-z0-9-]*[a-z0-9])?)+$/.test(host)) return null
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(user)) return null
  if (!env.JAP_INTAKE_IMAP_PASSWORD) return null
  if (!Number.isInteger(port) || port < 1 || port > 65535) return null
  if (mailbox.length > 200 || /[\r\n]/.test(mailbox)) return null
  return { host, port, user, mailbox }
}
export const intakeImapConfigured = (env: MailEnv = {}) => !!intakeImapConfig(env)

// ---- classification -------------------------------------------------------
// Deterministic rules first (sender + subject + filename + extracted text).
// `destination`: employee_file | payroll_archive | hr_documents | review.
// Salary LISTS cover many employees, so they go to the payroll archive, not
// to one employee; a single-employee payslip goes to that employee's file.
const RULES = [
  { kind: 'salary_list', destination: 'payroll_archive',
    test: (s: string) => /salary\s*list|كشف\s*(ال)?مرتبات|كشف\s*(ال)?رواتب/i.test(s) },
  { kind: 'payslip', destination: 'employee_file',
    test: (s: string) => /pay\s?slip|قسيمة\s*راتب|مفردات\s*راتب/i.test(s) },
  { kind: 'residence', destination: 'employee_file',
    test: (s: string) => /residence|entry permit|إقامة|تصريح دخول|gdrfa|dnrd/i.test(s) },
  { kind: 'eid_front', destination: 'employee_file',
    test: (s: string) => /emirates\s*id|identity card|الهوية الإماراتية|\bicp\b/i.test(s) },
  { kind: 'medical', destination: 'employee_file',
    test: (s: string) => /medical certificate|fitness|فحص طبي|شهادة طبية|dubaihealth/i.test(s) },
  { kind: 'insurance', destination: 'employee_file',
    test: (s: string) => /insurance|medical card|health card|تأمين|بطاقة صحية/i.test(s) },
  // Tickets are PARKED by Abdullah's order (2026-12-16): a ticket attachment
  // is downloaded to quarantine and held in the review queue, never filed.
  { kind: 'ticket', destination: 'review',
    test: (s: string) => /\b(pnr|e-?ticket|itinerary|boarding pass)\b|تذكرة سفر|حجز طيران/i.test(s) },
  { kind: 'passport', destination: 'employee_file',
    test: (s: string) => /passport|جواز سفر/i.test(s) },
  { kind: 'contract', destination: 'employee_file',
    test: (s: string) => /contract|offer letter|عقد عمل|عرض عمل/i.test(s) },
  { kind: 'licence', destination: 'employee_file',
    test: (s: string) => /driving licen[cs]e|رخصة قيادة/i.test(s) },
]
// Kinds that REPLACE the current document in the employee file (old version
// is archived, never hard-deleted). These need the strictest evidence.
export const REPLACING_KINDS = new Set(
  ['residence', 'eid_front', 'eid_back', 'passport', 'insurance', 'contract', 'licence', 'photo'])

export function classifyAttachment({ from = '', subject = '', filename = '', text = '' }: { from?: string, subject?: string, filename?: string, text?: string } = {}): Classification {
  const hay = `${from}\n${subject}\n${filename}\n${String(text).slice(0, 20000)}`
  const hits = RULES.filter(r => r.test(hay))
  if (hits.length === 1) return { kind: hits[0]!.kind, destination: hits[0]!.destination, ambiguous: false }
  if (hits.length > 1) {
    // e.g. a residence email whose attachment text also mentions insurance:
    // keep the first (most specific order above) but flag for the gate.
    return { kind: hits[0]!.kind, destination: hits[0]!.destination, ambiguous: true,
             alsoMatched: hits.slice(1).map(h => h.kind) }
  }
  return { kind: 'unknown', destination: 'review', ambiguous: false }
}

// ---- identifiers ----------------------------------------------------------
const normId = (v: unknown) => String(v || '').toUpperCase().replace(/[^A-Z0-9]/g, '')
export const nameKey = (v: unknown) => String(v || '').normalize('NFKC').toUpperCase()
  .replace(/^(MR|MS|MRS|MISS)\.?\s+/, '').replace(/[^A-Z\u0600-\u06FF]+/g, ' ').trim()

// Extract candidate identifiers from subject/filename/attachment text.
// These are only CANDIDATES: the worker looks each up in employees and the
// gate below decides. A number that matches no employee proves nothing.
export function extractIdentifiers({ subject = '', filename = '', text = '' }: { subject?: string, filename?: string, text?: string } = {}) {
  const hay = `${subject}\n${filename}\n${String(text).slice(0, 50000)}`
  const grab = (re: RegExp) => [...new Set([...hay.matchAll(re)].map(m => m[1]))]
  return {
    fileNos: grab(/(?:file\s*(?:no\.?|number)|رقم الملف)\s*[:#]?\s*(\d{3,10})\b/gi),
    passports: grab(/(?:passport\s*(?:no\.?|number)|جواز(?: سفر)?(?: رقم)?)\s*[:#]?\s*([A-Z0-9]{5,16})\b/gi).map(normId),
    residenceFileNos: grab(/(?:residence file|file no\.?)\s*[:#]?\s*(\d{2}\/\d{4}\/\d+\/\d+)\b/gi),
    emiratesIds: grab(/\b(784-?\d{4}-?\d{7}-?\d)\b/g).map(normId),
    ticketNos: grab(/(?:ticket\s*(?:no\.?|number)|رقم التذكرة)\s*[:#]?\s*(\d{3}[- ]?\d{10})\b/gi),
    pnrs: grab(/\bPNR\s*[:#]?\s*([A-Z0-9]{6})\b/gi),
  }
}

// ---- matching gate --------------------------------------------------------
// candidates: [{ file_no, name_en, name_ar, matchedBy: ['file_no'|'passport'|
//   'residence_file_no'|'emirates_id'|'exact_name'|'fuzzy_name', ...] }]
// extractedName: passenger/employee name read from the document ('' if none).
// trustedSender: DMARC-verified government/insurer sender for this kind.
const STRONG = new Set(['file_no', 'passport', 'residence_file_no', 'emirates_id'])
export function decideFiling({ classification, candidates = [], extractedName = '', trustedSender = false }: { classification: Classification, candidates?: Candidate[], extractedName?: string, trustedSender?: boolean }) {
  const review = (reason: string) => ({ action: 'review', reason })
  if (!classification || classification.destination === 'review') return review('unclassified_attachment')
  if (classification.destination === 'payroll_archive')
    return trustedSender
      ? { action: 'file_payroll_archive', reason: 'salary_list_multi_employee' }
      : review('salary_list_untrusted_sender')
  if (classification.destination === 'hr_documents')
    return { action: 'file_hr_documents', reason: 'general_office_document' }
  if (classification.ambiguous && REPLACING_KINDS.has(classification.kind))
    return review('ambiguous_kind_for_replacing_document')
  if (candidates.length === 0) return review('no_employee_match')
  if (candidates.length > 1) return review('multiple_employee_candidates')

  const c = candidates[0]!
  const strong = (c.matchedBy || []).filter(m => STRONG.has(m))
  const nameOk = !extractedName ||
    nameKey(extractedName) === nameKey(c.name_en) || nameKey(extractedName) === nameKey(c.name_ar)
  if (!nameOk) return review('identifier_and_name_disagree')

  if (REPLACING_KINDS.has(classification.kind)) {
    // Replacing a residence/passport/EID/insurance needs a strong identifier
    // AND (name corroboration or a trusted sender). Name alone never replaces.
    if (!strong.length) return review('replacing_document_without_strong_identifier')
    if (!extractedName && !trustedSender) return review('replacing_document_uncorroborated')
    return { action: 'file_employee', file_no: c.file_no, reason: `strong:${strong.join('+')}` }
  }
  // Additive documents (ticket, medical, payslip, other): a strong identifier,
  // or one exact full-name match, is enough. Fuzzy name alone is not.
  if (strong.length) return { action: 'file_employee', file_no: c.file_no, reason: `strong:${strong.join('+')}` }
  if ((c.matchedBy || []).includes('exact_name') && extractedName)
    return { action: 'file_employee', file_no: c.file_no, reason: 'exact_name_unique' }
  return review('weak_match_only')
}

// ---- dedupe ---------------------------------------------------------------
// Same file bytes for the same employee+kind = duplicate, skip. Same bytes
// claimed for a DIFFERENT employee = review (shared/family document or error).
export function dedupeDecision({ sha256, file_no, kind, existing = [] }: { sha256: string, file_no: string, kind: string, existing?: { sha256: string, file_no: string, kind: string }[] }) {
  const same = existing.filter(e => e.sha256 === sha256)
  if (same.some(e => e.file_no === file_no && e.kind === kind)) return { action: 'duplicate_skip' }
  if (same.length) return { action: 'review', reason: 'same_file_other_employee_or_kind' }
  return { action: 'new' }
}

// ---- outbox (sending) -----------------------------------------------------
// No path from draft to sent without a named approver; retry re-approves.
export const OUTBOX_FLOW = {
  draft: ['pending_approval', 'cancelled'],
  pending_approval: ['approved', 'draft', 'cancelled'],
  approved: ['sending', 'cancelled'],
  sending: ['sent', 'failed'],
  failed: ['pending_approval', 'cancelled'],
  sent: [], cancelled: [],
}
export const canTransition = (from: string, to: string) => ((OUTBOX_FLOW as Record<string, string[]>)[from] || []).includes(to)
export const canSend = (row: { status?: string, approved_by?: unknown, approved_at?: unknown } | null, env: MailEnv = {}) => !!row && row.status === 'approved' &&
  !!row.approved_by && !!row.approved_at && mailSendEnabled(env)
