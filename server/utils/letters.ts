import QRCode from 'qrcode'
import { createHash } from 'node:crypto'
import { formCss } from '../../shared/forms'
import { letterSpaceCss } from '../../shared/letterSpaces'
import { splitPages } from '../../shared/pagesplit'
import { fontCss } from '../../shared/fonts'
import { isPaper, isPaperIn, paperHasDate } from '../../shared/papers'
import { isEmp, isForm, LETTER_TYPES, refText, isCert, isSalary, dubaiToday, normalizeLetterHtml, type LetterType } from '../../shared/letters'
import { signatureCss, withManagerSignature } from '../../shared/signature'
import { passportRuleBlocked, passportRuleMessage } from '../../shared/passportRule'
export const isVoidish = (s: string) => s === 'voided'
export function appUrl(event: any) {
  const c = (useRuntimeConfig() as any).appUrl as string
  if (c) return c.replace(/\/$/, '')
  return `${getRequestProtocol(event, { xForwardedProto: true })}://${getRequestHost(event, { xForwardedHost: true })}`
}
export async function qrFor(event: any, ref: string) { return QRCode.toDataURL(`${appUrl(event)}/ar/verify?ref=${encodeURIComponent(ref)}`, { errorCorrectionLevel: 'H', margin: 1, width: 240 }) }
export function passportBlocked(emp: any, type: string, newNo?: string, bodyHtml?: string) {
  return passportRuleBlocked({ passportExpiry: emp?.passport_expiry, passportNo: emp?.passport_no, bodyHtml, detailPassportNo: newNo, templateHasPassport: isSalary(type) || isEmp(type), today: dubaiToday() })
}
export function passportExpiredError(name: string, expiry: string) {
  return createError({ statusCode: 422, statusMessage: 'passport_expired', message: passportRuleMessage(name || '', expiry || '') })
}
export async function nextRef(conn: any, year: number, series: 'OUT' | 'IN' = 'OUT') {
  const mmdd = dubaiToday().slice(5, 7) + dubaiToday().slice(8, 10)
  await conn.execute('INSERT IGNORE INTO letter_counters (series,year,last_no) VALUES (?,?,0)', [series, year])
  await conn.execute('SELECT last_no FROM letter_counters WHERE series=? AND year=? FOR UPDATE', [series, year])
  await conn.execute('UPDATE letter_counters SET last_no=last_no+1 WHERE series=? AND year=?', [series, year])
  const [[r]] = await conn.query('SELECT last_no FROM letter_counters WHERE series=? AND year=?', [series, year]) as any
  return { serial: Number(r.last_no), ref: refText(year, mmdd, Number(r.last_no), series) }
}
export const LETTER_COLS = 'id,ref_no,year,serial,type,lang,employee_file_no,employee_name,addressee,addressee_other,body_html,body_dir,edited_manually,detail,lh_top,lh_foot,status,created_by,created_at,issued_at,voided_at,void_reason,voided_by,approval'
// Full A4 HTML for the PDF (Chromium print). Absolute assets are inlined.
// signature: manager signature data URI, passed ONLY for manager-approved letters.
export function pdfHtml(l: any, qr: string | null, top: string, foot: string, stamp = '', signature = '') {
  const ref = l.ref_no || ''
  const issued = String(l.issued_at || '').slice(0, 10)
  const dt = issued ? issued.split('-').reverse().join('/') : new Date().toLocaleDateString('en-GB', { timeZone: 'Asia/Dubai' })
  const cert = isCert(l.type)
  const redNote = (isSalary(l.type) || isEmp(l.type)) ? '<div class="red" dir="ltr">This certificate is void if altered and valid for 3 months from the issue date.</div>' : ''
  const ver = cert ? `<div class="vn"><div>To verify this certificate, scan the QR code or open the verification page and enter the reference number shown below the QR code. Any change to the text cancels its validity unless certified by the office.</div><div class="vr">للتحقق من صحة هذه الشهادة، امسح رمز الاستجابة السريعة أو افتح صفحة التحقق وأدخل رقم المرجع الموضح أسفل رمز الاستجابة السريعة. أي تغيير في النص يلغي صلاحيتها ما لم يعتمده المكتب.</div></div>` : ''
  const qd = typeof l.detail === 'string' ? (() => { try { return JSON.parse(l.detail || '{}') } catch { return {} } })() : (l.detail || {})
  const qs = qd.qr ? ` style="width:${Number(qd.qr.w)}mm;transform:translate(${Number(qd.qr.x)}mm,0mm)"` : ''
  const qrBlock = qr ? `<div class="qr${l.type === 'leave' ? ' qrl' : ''}"><span class="qrwrap"${qs}><img src="${qr}"><span class="qrr" dir="ltr">${ref ? `<span>${ref}</span>` : ''}</span></span></div>` : ''
  const fit = Math.max(0, Math.min(2, Number(qd.fit) || 0)); const two = qd.pages === 2 && !isForm(l.type) && l.type !== 'exp'
  const bodyHtml = withManagerSignature(normalizeLetterHtml(String(l.body_html)), signature).replace(/src="\/stamp\.png"/g, `src="${stamp}"`)
  const meta = (isForm(l.type) || (isPaper(l.type) && !paperHasDate(l.type))) ? '' : `<div class="meta"><span dir="ltr">${l.type === 'salary_en' || l.type === 'employment_en' || l.type === 'exp' ? 'Date: ' : ''}${dt}</span><span dir="ltr"></span></div>`
  const voided = l.status === 'voided' ? '<div class="wm">CANCELLED / ملغى</div>' : ''
  return `<!doctype html><html lang="${l.lang === 'ar' ? 'ar' : 'en'}" dir="ltr"><head><meta charset="utf-8"><title>${LETTER_TYPES.find(t => t.value === l.type)?.en || l.type}</title><style>
@page{size:A4;margin:0}*{box-sizing:border-box}html,body{margin:0;padding:0}
body{font-family:"Times New Roman",Times,"Noto Naskh Arabic","Noto Sans Arabic",Tahoma,serif;color:#111;font-size:14.5px;width:210mm;height:297mm;position:relative;overflow:hidden}
.h{position:absolute;top:0;left:0;width:210mm}.ft{position:absolute;bottom:0;left:0;width:210mm}
.meta{position:absolute;top:44mm;left:19mm;right:19mm;font-weight:bold;font-size:13px;line-height:1.6;display:flex;justify-content:space-between}
.b{position:absolute;top:62mm;bottom:19mm;left:19mm;right:19mm;display:flex;flex-direction:column;line-height:1.9;justify-content:space-evenly;justify-content:safe space-evenly;font-size:var(--fs,14.5px);font-family:var(--ff,inherit)}
${letterSpaceCss('.b')}
.b{isolation:isolate}.b p{margin:0 0 5mm}.b td>p{margin:0}.b p.sig{position:relative;margin-top:2mm;padding-top:39mm;width:fit-content}.b p.sig[dir=rtl]{margin:10mm auto 27mm 0;padding-top:0;width:76.8mm;text-align:center}.b p.sig2{margin:0 auto 0 0;width:76.8mm;text-align:center}.b img.stamp{position:absolute;width:37.8mm;opacity:.62;left:calc(50% - 18.9mm);top:0;z-index:-1;pointer-events:none}.b p.sig[dir=rtl] img.stamp{top:-3.5mm;left:calc(50% - 18.9mm)}.b table{border-collapse:collapse}.b td,.b th{padding:1.4mm 3mm 1.4mm 0;vertical-align:top;border:1px solid #999}
.b table.plain td,.b table.plain th{border:0}.b table.plain{width:100%}
.b table.plain td:nth-child(2):not(:last-child){width:5mm}
.b .sg{display:flex;gap:8mm;margin-top:3mm;font-size:10.5px;color:#444}.b .sg>div{flex:1;border:1px solid #bbb;padding:2mm 3mm;min-height:13mm;vertical-align:top}.b .sg img.sgst{width:18mm;height:18mm;opacity:.9;display:block;margin:1mm auto}.b .sg span{color:#888;font-size:10px}.b table.sgt{width:100%;border-collapse:collapse;margin-top:3mm;font-size:10.5px;color:#444}.b table.sgt td{border:1px solid #bbb;padding:2mm 3mm;width:50%;height:13mm;vertical-align:top}.b table.sgt img.sgst{width:18mm;height:18mm;opacity:.9;display:block;margin:1mm auto}.b table.sgt span.sgl{color:#888;font-size:10px}
.tail{margin-top:auto}.tail .qr{margin-top:4mm}.b .nodes{flex:1;min-height:0;display:flex;flex-direction:column;justify-content:space-evenly;justify-content:safe space-evenly}.qr{text-align:center;font-size:11px;margin-top:auto;padding-top:4mm}.b p.fsig+.qr{margin-top:auto;text-align:right;padding-right:6mm}.b .qr.qrl{text-align:right;padding-right:6mm}.qr .qrwrap{display:inline-flex;flex-direction:column;align-items:center;width:25mm;line-height:0;vertical-align:top}.qr img{width:100%;height:auto;aspect-ratio:1;display:block;margin:0}.qr .qrr{display:block;width:max-content;max-width:none;margin-top:1mm;text-align:center;line-height:1.15;min-height:1.15em}.qr .qrr>span{color:#111;font-weight:bold;font-size:10px;letter-spacing:.02em;white-space:nowrap}
.vn{margin-top:2mm;display:flex;gap:8mm;font-size:8px;line-height:1.35;color:#222}.vn>div{flex:1}.vn .vr{direction:rtl;text-align:right}
.red{margin-top:1.5mm;text-align:center;color:#c00;font:bold 10.5px Arial,sans-serif;direction:ltr;unicode-bidi:isolate}
.wm{position:absolute;top:120mm;left:0;right:0;text-align:center;font:bold 70px Arial,sans-serif;color:rgba(200,50,50,.12);transform:rotate(-28deg)}
body.two{height:auto;overflow:visible}.pg{position:relative;width:210mm;height:297mm;overflow:hidden;page-break-after:always;break-after:page}.pg:last-child{page-break-after:auto;break-after:auto}.pg .h,.pg .ft{position:absolute}.pg .b{top:62mm}.pg .meta{top:44mm}
.b.t1 p,.pg.t1 .b p{margin-bottom:2mm}.b.t1,.pg.t1 .b{line-height:1.5}.b.t1 p.sig:not([dir=rtl]),.pg.t1 .b p.sig:not([dir=rtl]){margin-top:1mm}.b.t1 .qr{margin-top:auto}
.b.t1 p.sig:not([dir=rtl]) img.stamp,.pg.t1 .b p.sig:not([dir=rtl]) img.stamp,.b.t2 p.sig:not([dir=rtl]) img.stamp,.pg.t2 .b p.sig:not([dir=rtl]) img.stamp{top:0}
.b.t2 p,.pg.t2 .b p{margin-bottom:1mm}.b.t2,.pg.t2 .b{line-height:1.35}.b.t2 p.sig:not([dir=rtl]),.pg.t2 .b p.sig:not([dir=rtl]){margin-top:0}.b.t2 .qr{margin-top:auto}.b.t2{top:58mm}.b.t1 .vn,.b.t2 .vn{margin-top:1mm}
.b p.sig:not([dir=rtl]){font-size:1.12em;line-height:1.55}.b p.sig:not([dir=rtl]) strong{font-size:1.18em}.b p.sig[dir=rtl] span{font-size:1.15em!important}.b p.sig2 span{font-size:1.55em!important}.b p.sig2{line-height:1.5}${formCss('.b')}${signatureCss('.b')}.b.t1 p.sig:not([dir=rtl]) img.mgrsig,.pg.t1 .b p.sig:not([dir=rtl]) img.mgrsig,.b.t2 p.sig:not([dir=rtl]) img.mgrsig,.pg.t2 .b p.sig:not([dir=rtl]) img.mgrsig{top:7mm}.b.exp{top:56mm}.b p.ac{text-align:center}.b p.ac.big{line-height:3.3}.b p.ac.aj{text-align:justify}.b p.exptitle{background:#d9d9d9;border:1.3px solid #000;width:72mm;margin:0 auto 9mm;padding:2mm 3mm;text-align:center;line-height:1.5}.b.exp .qr{margin-top:auto}.b.exp .vn{margin-top:2mm}</style></head><body class="${two ? 'two' : ''}">${two ? '' : `<img class="h" src="${top}">`}${voided}
${two ? '' : meta}
${two ? twoPageBody(bodyHtml, `${ver}${redNote}${qrBlock}`, l.body_dir, top, foot, fit, meta, qd.font) : `<div class="b${l.type === 'exp' ? ' exp' : ''}${fit ? ' t' + fit : ''}" style="${fontCss(qd.font)}" dir="${l.body_dir}">${bodyHtml}${ver}${redNote}${qrBlock}</div><img class="ft" src="${foot}">`}</body></html>`
}
export { isPaper, isPaperIn, paperHasDate }
export { isAddr, isCert, isSalary, LETTER_TYPES, dubaiToday, isForm, isFree } from '../../shared/letters'

// Two-page body: both pages carry the letterhead; the QR, ref and verify note sit on the last page. Blocks are split by splitPages() inside Chromium.
function twoPageBody(bodyHtml: string, tail: string, dir: string, top: string, foot: string, fit: number, meta: string, font?: any) {
  const pg = (n: number, first: boolean) => `<div class="pg${fit ? ' t' + fit : ''}" data-pg="${n}"><img class="h" src="${top}">${first ? meta : ''}<div class="b" data-host style="${fontCss(font)}" dir="${dir}"><div class="nodes">${first ? bodyHtml : ''}</div>${first ? `<div class="tail">${tail}</div>` : ''}</div><img class="ft" src="${foot}"></div>`
  return pg(1, true) + pg(2, false)
}
export { splitPages }
