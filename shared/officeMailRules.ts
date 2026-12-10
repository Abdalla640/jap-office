export const MEDICAL = 'salem-noreply@dubaihealth.ae'
export const PERMIT = 'no-reply@dnrd.ae'
export const approvedPermitSubject = (subject: string) => /^entry permit request has been approved[.!]?$/i.test(subject.trim())
export const medicalSubject = (subject: string) => /^medical certificate issuance[.!]?$/i.test(subject.trim())

// Only the receiving Gmail result, with a matching DMARC From domain. Never use sender-authored assertions in the message body.
export function senderVerified(from: string, expected: string, topReceiverResult: string) {
  if (from.toLowerCase() !== expected || !/^mx\.google\.com\s*;/i.test(topReceiverResult.trim())) return false
  const domain = expected.split('@')[1]!.replace(/\./g, '\\.')
  return topReceiverResult.split(';').slice(1).some(s => /^\s*dmarc=pass\b/i.test(s) && new RegExp(`(?:^|\\s)header\\.from=${domain}(?=\\s|$)`, 'i').test(s))
}

export function parseApprovalMail(text: string, html: string) {
  const applicationIds = new Set(Array.from((text || html.replace(/<[^>]*>/g, ' ')).matchAll(/(?:application no\.?\s*:?|الطلب رقم)\s*(\d{10,30})\b/gi), m => m[1]!))
  const appNo = applicationIds.size === 1 ? Array.from(applicationIds)[0]! : ''
  const candidates = new Set(Array.from((`${html} ${text}`).matchAll(/https?:\/\/[^\s"'<>]+/gi), m => m[0].replace(/&amp;|&#38;|&#x26;/gi, '&')).filter(raw => !/^https?:\/\/www\.w3\.org\//i.test(raw)))
  if (candidates.size !== 1) return { appNo, linkOk: false }
  const raw = Array.from(candidates)[0]!
  const linkOk = /^https:\/\/smart\.gdrfad\.gov\.ae\/SmartChannels_Printing\/DownloadReport\.aspx\?token=[^&?#;\\\s<>"']+$/i.test(raw)
    && raw.startsWith('https://smart.gdrfad.gov.ae/SmartChannels_Printing/DownloadReport.aspx?token=')
  return { appNo, linkOk }
}

const clean = (value: string) => value.normalize('NFKC').replace(/[\u200e\u200f\u202a-\u202e\u2066-\u2069]/g, '')
export const passportKey = (value: string) => value.normalize('NFKC').trim().toUpperCase().replace(/[\s-]+/g, '')
export const englishNameKey = (value: string) => clean(value).toUpperCase().trim().replace(/^(MR|MS|MRS|MISS)\.?\s+/, '').replace(/[^A-Z]+/g,' ').trim()
export function parseMedicalCertificate(text: string) {
  const source = clean(text)
  if (!/\bMedical Certificate\b/i.test(source)) return null
  const lines = source.split('\n').map(l => l.trimStart())
  const row = (label: RegExp) => {
    const matches = lines.map(l => l.match(label)).filter(Boolean)
    if (matches.length !== 1) return ''
    return String(matches[0]?.[1] || '').trim()
  }
  const pass = passportKey(row(/^Passport No\.(?:\s*:\s*| {2,})([A-Z0-9][A-Z0-9 -]{4,18}?)(?: {2,}|$)/i))
  const name = englishNameKey(row(/^Name(?:\s*:\s*| {2,})([A-Za-z][A-Za-z '.-]+?)(?: {2,}|$)/i))
  return /^[A-Z0-9]{5,16}$/.test(pass) && name.split(' ').length >= 2 ? { passport: pass, name } : null
}

export function medicalEmailName(text: string) {
  const matches = Array.from(clean(text).matchAll(/^\s*Dear[ \t]+([A-Za-z][A-Za-z '.-]{2,120}),[ \t]*$/gim))
  return matches.length === 1 ? englishNameKey(matches[0]![1]!) : ''
}
