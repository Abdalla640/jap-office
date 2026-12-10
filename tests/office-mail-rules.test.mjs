import { test } from 'node:test'
import assert from 'node:assert/strict'
import { approvedPermitSubject, parseApprovalMail, parseMedicalCertificate, senderVerified, MEDICAL } from '../shared/officeMailRules.ts'
const app = '22699900000001'
const body = `Your entry permit application no: ${app} is approved.\nلقد تم الموافقة على الطلب رقم ${app}`
const url = 'https://smart.gdrfad.gov.ae/SmartChannels_Printing/DownloadReport.aspx'
const link = `${url}?token=DEMO%2B1`
test('only one exact official URL, with a non-empty token', () => {
  assert.deepEqual(parseApprovalMail(body, `<a href="${link}">Download</a>`), {appNo: app, linkOk: true})
  const invalid = [`${url}?token=`, `${url}?token=x&token=y`, `${url}?token=x#fragment`, `${url}?token=x&amp;other=y`, `${link} https://example.org`, link.replace('https:', 'http:'), link.replace('.ae/', '.ae:443/'), link.replace('.ae/', '.ae.example/'), link.replace('DownloadReport', 'Other')]
  for (const value of invalid) assert.deepEqual(parseApprovalMail(body, value), {appNo: app, linkOk: false})
  assert.equal(parseApprovalMail(body + '\nApplication no: 22699900000002', link).appNo, '')
  assert.equal(approvedPermitSubject('Entry Permit Cancelation'), false)
})
test('verify exact sender and successful aligned receiver authentication', () => {
  const auth = 'mx.google.com; dmarc=pass (p=REJECT) header.from=dubaihealth.ae'
  assert.equal(senderVerified(MEDICAL, MEDICAL, auth), true)
  for (const value of ['', auth.replace('mx.google.com', 'example.org'), auth.replace('pass', 'fail'), auth.replace('dubaihealth.ae','dubaihealth.ae.example.org')]) assert.equal(senderVerified(MEDICAL, MEDICAL, value), false)
  assert.equal(senderVerified('another@dubaihealth.ae', MEDICAL, auth), false)
})
test('certificate requires one exact field for passport and full English name', () => {
  const sample = 'Medical Certificate\nName                  SARA KHALID MANSOUR\nPassport No.          DM1234567\n'
  assert.deepEqual(parseMedicalCertificate(sample), {passport: 'DM1234567', name: 'SARA KHALID MANSOUR'})
  assert.equal(parseMedicalCertificate(sample + 'Passport No.       DM7654321'), null)
  assert.equal(parseMedicalCertificate(sample.replace('Passport No.', 'Other field.')), null)
})
