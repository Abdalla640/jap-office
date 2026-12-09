// Public: match the issued reference, tolerating how people type what is printed
// ("Ref:JAP/OUT/2026/1209/0097", "JAP/OUT/2026/1209/0097", extra spaces/case).
// No salary or personal data is returned.
export default defineEventHandler(async (event) => {
  const raw = String(getQuery(event).ref || '').trim()
  if (!raw || raw.length > 60) return { found: false }
  const stripped = raw.replace(/^\s*ref\s*:?\s*/i, '').trim().toUpperCase()
  if (!stripped) return { found: false }
  const withPrefix = 'Ref:' + stripped
  let rows: any[]
  try {
    [rows] = await db().execute(
      'SELECT ref_no,status,issued_at FROM letters WHERE status IN ("issued","voided") AND (ref_no=? OR ref_no=? OR UPPER(ref_no)=? OR UPPER(ref_no)=?)',
      [raw, withPrefix, raw.toUpperCase(), withPrefix.toUpperCase()]) as any
  } catch { setResponseStatus(event, 503); return { found: false, unavailable: true } }
  const l = rows[0]
  return l ? { found: true, status: l.status, ref: l.ref_no, issued_at: l.issued_at } : { found: false }
})
