// Run: node --test tests/mail-pipeline.test.mjs (pure logic; no network, DB or mailbox)
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { classifyAttachment, extractIdentifiers, decideFiling, dedupeDecision,
         mailReadEnabled, mailFileEnabled, canSend, canTransition,
         intakeImapConfig, intakeImapConfigured, INTAKE_MAILBOX } from '../shared/mailPipeline.ts'

const emp = (matchedBy) => [{ file_no: '1001', name_en: 'Test Person', name_ar: '', matchedBy }]

test('gates default off; filing needs read+file, sending needs both send flags', () => {
  assert.equal(mailReadEnabled({}), false)
  assert.equal(mailFileEnabled({ JAP_OFFICE_MAIL_ENABLE: '1' }), true) // strong-match auto-archive approved
  assert.equal(mailFileEnabled({ JAP_OFFICE_MAIL_ENABLE: '1', JAP_OFFICE_MAIL_FILE_ENABLE: '0' }), false)
  assert.equal(mailFileEnabled({ JAP_OFFICE_MAIL_ENABLE: '1', JAP_OFFICE_MAIL_FILE_ENABLE: '1' }), true)
  assert.equal(canSend({ status: 'approved', approved_by: 1, approved_at: 'x' },
    { JAP_ALLOW_OFFICE_EMAIL: '1' }), false)
})

test('classification: salary list to payroll archive, residence to employee, ticket parked in review', () => {
  assert.equal(classifyAttachment({ subject: 'Salary List March' }).destination, 'payroll_archive')
  const tk = classifyAttachment({ filename: 'ticket.pdf', text: 'PNR ABC123 e-ticket' })
  assert.equal(tk.kind, 'ticket'); assert.equal(tk.destination, 'review')
  assert.equal(classifyAttachment({ from: 'no-reply@dnrd.ae', subject: 'Entry permit request has been approved' }).kind, 'residence')
  assert.equal(classifyAttachment({ subject: 'hello', filename: 'scan.pdf' }).destination, 'review')
})

test('identifiers extracted as candidates only', () => {
  const ids = extractIdentifiers({ subject: 'File No: 1001', text: 'Passport No: A1234567 PNR: ABC123' })
  assert.deepEqual(ids.fileNos, ['1001']); assert.deepEqual(ids.passports, ['A1234567'])
  assert.deepEqual(ids.pnrs, ['ABC123'])
})

test('gate: strong id + name files; weak/ambiguous/multiple go to review', () => {
  const ticket = classifyAttachment({ subject: 'Medical certificate fitness' })
  assert.equal(decideFiling({ classification: ticket, candidates: emp(['passport']),
    extractedName: 'Test Person' }).action, 'file_employee')
  assert.equal(decideFiling({ classification: ticket, candidates: emp(['fuzzy_name']),
    extractedName: 'Test Persn' }).action, 'review')
  assert.equal(decideFiling({ classification: ticket,
    candidates: [...emp(['passport']), { file_no: '1002', name_en: 'Other', matchedBy: ['passport'] }],
    extractedName: 'Test Person' }).action, 'review')
  assert.equal(decideFiling({ classification: ticket, candidates: emp(['passport']),
    extractedName: 'Someone Else' }).reason, 'identifier_and_name_disagree')
})

test('gate: replacing documents need strong id AND corroboration', () => {
  const res = classifyAttachment({ subject: 'Residence renewal' })
  assert.equal(decideFiling({ classification: res, candidates: emp(['exact_name']),
    extractedName: 'Test Person' }).action, 'review')
  assert.equal(decideFiling({ classification: res, candidates: emp(['residence_file_no']) }).action, 'review')
  assert.equal(decideFiling({ classification: res, candidates: emp(['residence_file_no']),
    trustedSender: true }).action, 'file_employee')
})

test('dedupe: same employee+kind skips, other employee reviews', () => {
  const ex = [{ sha256: 'a'.repeat(64), file_no: '1001', kind: 'ticket' }]
  assert.equal(dedupeDecision({ sha256: 'a'.repeat(64), file_no: '1001', kind: 'ticket', existing: ex }).action, 'duplicate_skip')
  assert.equal(dedupeDecision({ sha256: 'a'.repeat(64), file_no: '1002', kind: 'ticket', existing: ex }).action, 'review')
})

test('outbox has no shortcut to sent', () => {
  assert.equal(canTransition('draft', 'sent'), false)
  assert.equal(canTransition('failed', 'pending_approval'), true)
})


test('intake IMAP config: complete TLS box only, password never returned', () => {
  assert.equal(INTAKE_MAILBOX, 'intake@codeixi.com')
  assert.equal(intakeImapConfigured({}), false)
  const base = { JAP_INTAKE_IMAP_HOST: 'imap.hostinger.com',
    JAP_INTAKE_IMAP_USER: 'intake@codeixi.com', JAP_INTAKE_IMAP_PASSWORD: 'host-only' }
  const cfg = intakeImapConfig(base)
  assert.deepEqual(cfg, { host: 'imap.hostinger.com', port: 993,
    user: 'intake@codeixi.com', mailbox: 'INBOX' })
  assert.equal('password' in cfg, false)
  assert.equal(intakeImapConfig({ ...base, JAP_INTAKE_IMAP_PASSWORD: '' }), null)
  assert.equal(intakeImapConfig({ ...base, JAP_INTAKE_IMAP_HOST: 'bad host' }), null)
  assert.equal(intakeImapConfig({ ...base, JAP_INTAKE_IMAP_PORT: '99999' }), null)
  assert.equal(intakeImapConfig({ ...base, JAP_INTAKE_IMAP_USER: 'not-an-email' }), null)
  // Observation first: intake configured alone opens neither filing nor sending.
  assert.equal(mailFileEnabled(base), false)
  assert.equal(canSend({ status: 'approved', approved_by: 1, approved_at: 'x' }, base), false)
})
