// Public: exact match on the issued reference only. No salary or personal data is returned.
export default defineEventHandler(async (event) => {
  const ref = String(getQuery(event).ref || '').trim()
  if (!ref || ref.length > 60) return { found: false }
  let rows: any[]
  try { [rows] = await db().execute('SELECT ref_no,status,issued_at FROM letters WHERE ref_no=? AND status IN ("issued","voided")', [ref]) as any } catch { setResponseStatus(event, 503); return { found: false, unavailable: true } }
  const l = rows[0]
  return l ? { found: true, status: l.status, ref: l.ref_no, issued_at: l.issued_at } : { found: false }
})
