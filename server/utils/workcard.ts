// Work-ID card as a high-quality PDF (his Dec 10 order, as in V211). Same markup and CSS as the card in the employee file (app/pages/employees/[fileNo].vue + v211.css, .wcard rules).
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
const CSS = `.wcard{width:856px;height:540px;position:relative;background:#fff;border-radius:34px;overflow:hidden;direction:ltr;font-family:sans-serif}
.wcard-wm{position:absolute;right:-120px;top:-60px;width:560px;height:560px;opacity:.13}
.wcard-frame{position:absolute;inset:12px;border:2px solid #b8932f;border-radius:20px}
.wcard-t1{position:absolute;left:40px;right:40px;top:30px;text-align:center;font-size:26px;font-weight:700;letter-spacing:5px;color:#8a6d12}
.wcard-t2{position:absolute;left:40px;right:40px;top:66px;text-align:center;font-size:18px;font-weight:600;letter-spacing:.5px;color:#8a6d12}
.wcard-line{position:absolute;left:50px;right:50px;height:2px;background:#b8932f}
.wcard-photo2{position:absolute;left:50px;top:124px;width:200px;height:258px;border:4px solid #b8932f;border-radius:14px;overflow:hidden;background:#e8e3d3;display:flex;align-items:center;justify-content:center;color:#8a7a45;font-size:20px}
.wcard-photo2 img{width:100%;height:100%;object-fit:cover;object-position:50% 15%}
.wcard-info2{position:absolute;left:290px;right:50px;top:124px;bottom:104px;display:flex;flex-direction:column;gap:10px}
.wcard-ar{text-align:right;direction:rtl;font-weight:700;color:#3b2f06;line-height:1.2}
.wcard-en{font-weight:700;color:#8a6d12;letter-spacing:1px;line-height:1.2}
.wcard-job{color:#3b2f06;line-height:1.2}
.wcard-eid{font-size:22px;font-weight:700;letter-spacing:1px;color:#3b2f06}
.wcard-no2{position:absolute;left:50px;right:50px;bottom:34px;height:48px;display:flex;align-items:center;justify-content:space-between;color:#8a6d12}
.wcard-fn{font-size:17px;font-weight:600;letter-spacing:4px}
.wcard-no2 b{font-size:38px;font-weight:700;letter-spacing:7px}
.wcard-fn2{font-size:20px;font-weight:600}`
const esc = (s: any) => String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' } as any)[c])
function logoData(): string {
  for (const d of [process.env.JAP_PUBLIC_DIR || join(process.cwd(), 'public'), join(process.cwd(), '.output/public')]) { try { return 'data:image/png;base64,' + readFileSync(join(d, 'logo.png')).toString('base64') } catch {} }
  return ''
}
export function workCardHtml(e: any, photo: { mime: string, data: Buffer } | null, ar: boolean): string {
  const nameAr = e.name_ar || '', nameEn = e.name_en || ''
  const job = (ar && e.job_title_ar ? e.job_title_ar : e.job_title) || ''
  const photoHtml = photo ? `<img src="data:${photo.mime};base64,${photo.data.toString('base64')}" alt="">` : `<span>${ar ? 'بدون صورة' : 'No photo'}</span>`
  return `<!doctype html><html><head><meta charset="utf-8"><style>@page{size:856px 540px;margin:0}html,body{margin:0;background:#fff;-webkit-print-color-adjust:exact;print-color-adjust:exact}${CSS}</style></head><body><div class="wcard">
<img class="wcard-wm" src="${logoData()}" alt="">
<div class="wcard-frame"></div>
<div class="wcard-t1">JEBEL ALI PALACE OFFICE</div>
<div class="wcard-t2">For His Highness Sheikh Saeed Bin Maktoum Bin Rashid Al Maktoum</div>
<div class="wcard-line" style="top:104px"></div>
<div class="wcard-photo2">${photoHtml}</div>
<div class="wcard-info2">
<div class="wcard-ar" style="font-size:${nameAr.length > 24 ? 30 : 36}px">${esc(nameAr)}</div>
<div class="wcard-en" style="font-size:${nameEn.length > 34 ? 17 : 20}px">${esc(nameEn)}</div>
<div class="wcard-job" style="font-size:${job.length > 30 ? 20 : 24}px">${esc(job)}</div>
<div class="wcard-eid" dir="ltr">EID ${esc(e.emirates_id_no || e.passport_no || '')}</div>
</div>
<div class="wcard-line" style="bottom:92px"></div>
<div class="wcard-no2"><span class="wcard-fn">FILE NO.</span><b>${esc(e.file_no)}</b><span class="wcard-fn2">رقم الملف</span></div>
</div></body></html>`
}
