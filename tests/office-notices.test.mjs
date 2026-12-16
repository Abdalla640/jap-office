import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { noticeForAudit } from '../shared/notices.ts'

test('manager approval notifies the office, linked to the request', () => {
  const n = noticeForAudit('request_approve', 'letter', '126', 'leave')
  assert.match(n.title_ar, /اعتمد المدير/)
  assert.equal(n.link, '/requests/126')
  // issuing inside the approval must not double-notify
  assert.equal(noticeForAudit('letter_issue', 'letter', 'IN-2026-0001', 'leave 40665 [manager approval]'), null)
  assert.ok(noticeForAudit('request_reject', 'letter', '126', 'leave: reason'))
  assert.ok(noticeForAudit('request_return', 'letter', '126', 'leave'))
})

test('every addition/edit notifies; sign-in and downloads do not', () => {
  for (const [a, e, id] of [
    ['employee_create', 'employee', '60123'], ['employee_update', 'employee', '40665'],
    ['document_save', 'employee', '40665'], ['insurance_save', 'employee', '40665'],
    ['letter_draft', 'letter', '200'], ['letter_edit', 'letter', '200'],
    ['payroll_add', 'payroll', '2026-12'], ['payroll_lock', 'payroll', '2026-12'],
    ['template_save', 'template', '3'], ['user_create', 'user', '9'],
    ['office_mail_sent', 'office_mail_outbox', '4'], ['some_future_edit', 'thing', '1']
  ]) assert.ok(noticeForAudit(a, e, id, 'x'), a)
  for (const a of ['login', 'login_failed', 'backup_download', 'employees_export',
    'permit_create', 'medical_email_filed', 'office_mail_auto_filed'])
    assert.equal(noticeForAudit(a, 'employee', '40665', 'x'), null, a)
})

test('links and file numbers point at the changed record', () => {
  assert.equal(noticeForAudit('employee_update', 'employee', '40665', 'name').link, '/employees/40665')
  assert.equal(noticeForAudit('employee_update', 'employee', '40665', 'name').file_no, '40665')
  assert.equal(noticeForAudit('letter_draft', 'letter', '200', 'salary_en 40665').link, '/letters/200')
  assert.equal(noticeForAudit('payroll_edit', 'payroll', '55', '1000').link, '/payroll')
})

test('audit() writes the notice in the same call/transaction', () => {
  const db = readFileSync(new URL('../server/utils/db.ts', import.meta.url), 'utf8')
  assert.match(db, /noticeForAudit\(action, entity, entityId, detail\)/)
  assert.match(db, /INSERT INTO office_notices/)
})
