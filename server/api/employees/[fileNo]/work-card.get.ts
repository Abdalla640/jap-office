// Download the work-ID card as a PDF (high quality, vector text). Office and manager.
export default defineEventHandler(async (event) => {
  await requireUser(event)
  const fileNo = getRouterParam(event, 'fileNo') ?? ''
  const [[e]] = await db().execute('SELECT file_no,name_en,name_ar,job_title,job_title_ar,passport_no,emirates_id_no FROM employees WHERE file_no=?', [fileNo]) as any
  if (!e) throw createError({ statusCode: 404 })
  const [[d]] = await db().query("SELECT mime,data,storage,b2_key FROM employee_documents WHERE file_no=? AND kind='photo' AND page_no=1 AND deleted_at IS NULL", [fileNo]) as any
  let photo: { mime: string, data: Buffer } | null = null
  if (d) {
    if (d.storage === 'b2') { const o = await b2Get(String(d.b2_key || '')); if (o) photo = { mime: o.mime || d.mime, data: Buffer.from(o.data) } }
    else photo = { mime: d.mime, data: d.data }
  }
  const ar = String(getQuery(event).lang || 'ar') !== 'en'
  const html = workCardHtml(e, photo, ar)
  let pdf: Buffer
  try { pdf = await htmlToPdf(html, { width: '856px', height: '540px' }) } catch (err: any) {
    if (err?.statusCode !== 503) throw err
    setResponseHeader(event, 'content-type', 'text/html; charset=utf-8'); setResponseHeader(event, 'x-pdf-fallback', 'print')
    return html.replace('</body>', '<script>addEventListener("load",()=>setTimeout(()=>print(),300))</script></body>')
  }
  setResponseHeader(event, 'content-type', 'application/pdf')
  setResponseHeader(event, 'content-disposition', `attachment; filename="work-card-${encodeURIComponent(fileNo)}.pdf"`)
  setResponseHeader(event, 'cache-control', 'private, no-store')
  return pdf
})
