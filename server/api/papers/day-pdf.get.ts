import { z } from 'zod'
// One PDF with every paper issued on a Dubai date (office copy for the manager's signature).
const Q = z.object({ date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/) })
const extract = (html: string) => ({ style: (html.match(/<style>([\s\S]*?)<\/style>/) || [,''])[1], attrs: ((html.match(/<body([^>]*)>/) || [,''])[1] || '').replace('<body', ''), inner: (html.match(/<body[^>]*>([\s\S]*?)<\/body>/) || [,,''])[2] })
export default defineEventHandler(async (event) => {
  await requireUser(event)
  const q = Q.safeParse(getQuery(event)); if (!q.success) throw createError({ statusCode: 422, statusMessage: 'invalid' })
  const [rows] = await db().execute(`SELECT ${LETTER_COLS} FROM letters WHERE status='issued' AND DATE(issued_at)=? ORDER BY series, serial, id LIMIT 100`, [q.data.date]) as any
  if (!rows.length) throw createError({ statusCode: 404, statusMessage: 'no_papers' })
  const custNow = await customLetterheads()
  const signedIds = await managerApprovedIds(rows.map((r: any) => Number(r.id)))
  let css = ''; const secs: string[] = []
  for (const l of rows) {
    const qr = l.ref_no ? await qrFor(event, l.ref_no) : null
    const { top, foot, stamp } = letterheads({ top: l.lh_top || custNow.top, foot: l.lh_foot || custNow.foot })
    const x = extract(pdfHtml(l, qr, top, foot, stamp, signedIds.has(Number(l.id)) ? MANAGER_SIGNATURE : ''))
    if (!css) css = x.style
    secs.push(`<div class="pgsec"${x.attrs}>${x.inner}</div>`)
  }
  const html = `<!doctype html><html><head><meta charset="utf-8"><title>papers ${q.data.date}</title><style>${css}\nbody{height:auto!important;overflow:visible!important}.pgsec{width:210mm;height:297mm;position:relative;overflow:hidden;page-break-after:always}.pgsec:has(.pg[data-pg]){height:auto;overflow:visible}</style></head><body>${secs.join('')}</body></html>`
  let pdf: Buffer
  try { pdf = await htmlToPdf(html) } catch (e: any) {
    if (e?.statusCode !== 503) throw e
    setHeader(event, 'Content-Type', 'text/html; charset=utf-8'); setHeader(event, 'X-Pdf-Fallback', 'print')
    return html.replace('</body>', `<script>addEventListener('load',()=>setTimeout(()=>{(${fitLetter.toString()})(document,(${splitPages.toString()}));print()},300))</script></body>`)
  }
  setHeader(event, 'Content-Type', 'application/pdf'); setHeader(event, 'Content-Disposition', `inline; filename="papers-${q.data.date}.pdf"`)
  return pdf
})
