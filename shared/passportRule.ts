// Abdullah 2026-12-16: no employee may be issued anything bearing their
// passport number while the passport is expired. Drafts stay viewable and
// editable; enforcement happens at send-to-manager and at issuance/approval.
const norm = (s: unknown) => String(s || '').toUpperCase().replace(/[^A-Z0-9]/g, '')

export function passportRuleBlocked(o: {
  passportExpiry?: string | null
  passportNo?: string | null
  bodyHtml?: string | null
  detailPassportNo?: string | null
  templateHasPassport?: boolean
  today: string
}): boolean {
  const pe = String(o.passportExpiry || '').slice(0, 10)
  if (!pe || pe >= o.today) return false
  const body = norm(String(o.bodyHtml || '').replace(/<[^>]+>/g, ' '))
  const oldNo = norm(o.passportNo)
  const detNo = norm(o.detailPassportNo)
  // A renewed passport entered as a different number, with the old expired
  // number nowhere in the paper, is not bearing the expired passport.
  if (detNo && detNo !== oldNo && !(oldNo && body.includes(oldNo))) return false
  if (oldNo && body.includes(oldNo)) return true
  if (detNo) return true
  return !!o.templateHasPassport
}

export function passportRuleMessage(name: string, expiry: string) {
  const d = String(expiry || '').slice(0, 10).split('-').reverse().join('/')
  return `ممنوع الإصدار: جواز سفر ${name} منتهي بتاريخ ${d}، ولا يصدر له أي ورقة برقم جوازه والجواز منتهي. / Issuance blocked: ${name}'s passport expired on ${d}; nothing bearing their passport number may be issued while it is expired.`
}
