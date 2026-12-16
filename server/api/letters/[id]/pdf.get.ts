import { fitLetter, splitPages } from '../../../../shared/pagesplit'
export default defineEventHandler(async (event) => {
  await requireUser(event)
  const [rows] = await db().execute(`SELECT ${LETTER_COLS} FROM letters WHERE id=?`, [Number(getRouterParam(event, 'id'))]) as any
  const l = rows[0]
  if (!l) throw createError({ statusCode: 404, statusMessage: 'not_found' })
  if (l.status === 'draft') throw createError({ statusCode: 409, statusMessage: 'not_issued' })
  const qr = l.ref_no ? await qrFor(event, l.ref_no) : null
  const cust = await customLetterheads()
  const { top, foot, stamp } = letterheads({ top: l.lh_top || cust.top, foot: l.lh_foot || cust.foot })
  const signed = await managerApproved(l.id)
  const html = pdfHtml(l, qr, top, foot, stamp, signed ? MANAGER_SIGNATURE : '')
  let pdf: Buffer
  try { pdf = await htmlToPdf(html) } catch (e: any) {
    if (e?.statusCode !== 503) throw e
    // No Chrome on shared hosting: hand back the print-ready page so the browser saves the PDF.
    setHeader(event, 'Content-Type', 'text/html; charset=utf-8')
    setHeader(event, 'X-Pdf-Fallback', 'print')
    return html.replace('</body>', `<script>addEventListener('load',()=>setTimeout(()=>{(${fitLetter.toString()})(document,(${splitPages.toString()}));print()},300))</script></body>`)
  }
  const nm = `${LETTER_TYPES.find(t => t.value === l.type)?.en || l.type} - ${l.employee_name || ''} - ${l.ref_no || ''}`.replace(/[\\/:*?"<>|\r\n]+/g, '-').replace(/\s+/g, ' ').trim()
  const asc = nm.replace(/[^A-Za-z0-9 _.-]/g, '').trim() || 'letter'
  setHeader(event, 'Content-Type', 'application/pdf'); setHeader(event, 'Content-Disposition', `inline; filename="${asc}.pdf"; filename*=UTF-8''${encodeURIComponent(nm)}.pdf`)
  return pdf
})
