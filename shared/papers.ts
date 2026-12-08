// Entry, COVID and visa papers (option B: editable Word-like text). Wording and order follow V211 (41_V166.js semiHtml/dailyHtml/visaHtml/covidHtml).
// The body is flow HTML with classes only (the editor keeps classes, not inline styles). Date, letterhead, ref and QR are added around it.
const dmy = (iso: string | null | undefined) => { const p = String(iso || '').slice(0, 10).split('-'); return p.length === 3 && p[0] ? `${p[2]}/${p[1]}/${p[0]}` : '' }
const E = (s: unknown) => String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
export type PaperType = 'entry_semi' | 'entry_daily' | 'covid' | 'visa'
export const PAPER_TYPES: { value: PaperType, ar: string, en: string }[] = [
  { value: 'entry_semi', ar: 'طلب دخول شركة (نصف سنوية)', en: 'Company entry request (semi-annual)' },
  { value: 'entry_daily', ar: 'طلب دخول شركة (يومية)', en: 'Company entry request (daily)' },
  { value: 'covid', ar: 'طلب فحص كوفيد', en: 'COVID test request' },
  { value: 'visa', ar: 'طلب تأشيرة خارجية', en: 'External visa request' }
]
// User decision: daily entry and COVID are internal requests (IN series, Requests); semi-annual entry and visa are letters to authorities (OUT series, Letters).
export const isPaperIn = (t: string) => t === 'entry_daily' || t === 'covid'
export const isPaper = (t: string) => PAPER_TYPES.some(x => x.value === t)
// Papers that print the letter date at the top (all but the daily entry request, whose dates sit inside its table).
export const paperHasDate = (t: string) => t === 'entry_semi' || t === 'covid' || t === 'visa'
export const plus6 = (iso: string) => { const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso || ''); if (!m) return ''; const d = new Date(Date.UTC(+m[1]!, +m[2]! - 1 + 6, +m[3]!)); d.setUTCDate(d.getUTCDate() - 1); return d.toISOString().slice(0, 10) }
export const VISA_KINDS: [string, string, string][] = [['emb', 'تاشيرة من سفارة', 'Visa from an embassy'], ['cons', 'تاشيرة من قنصلية', 'Visa from a consulate'], ['sch', 'فيزا شنجن من قنصلية', 'Schengen visa from a consulate']]
export type PaperInput = Record<string, any>
const SIG = '<p dir="rtl" class="sig"><img class="stamp r" src="/stamp.png"><strong><span style="font-size:18px">المدير التنفيذي</span></strong></p><p dir="rtl" class="sig2"><strong><span style="font-size:28px">ربيع أحمد ربيع العوضي</span></strong></p>'
const two = (a: string, b: string) => `<table class="pa0"><tbody><tr><td dir="rtl" class="r"><p class="ph">${a}</p></td><td dir="rtl" class="l"><p class="ph">${b}</p></td></tr></tbody></table>`
export function buildPaper(t: PaperType, X: PaperInput): string {
  if (t === 'entry_semi') {
    const parts: string[] = []
    if (String(X.w ?? '').trim()) parts.push(`عدد العمال (<strong>${E(X.w)}</strong>) .`)
    if (String(X.car ?? '').trim()) parts.push(`عدد السيارات (<strong>${E(X.car)}</strong>) .`)
    return two('سعادة العميد/ محمد عبيد بن حميدان', 'الموقر ,,') + '<p dir="rtl" class="ph">مدير مركز شرطة ند الشبا .</p>' + '<p dir="rtl" class="pa pgr">تحية طيبة وبعد ،،،</p>' +
      `<p dir="rtl" class="pa pj">نرجو إتخاذ الإجراءات اللازمة لإستخراج تصريح دخول لقصر جبل علي التابع لسمو الشيخ/ <strong>سعيد بن مكتوم بن راشد آل مكتوم</strong> , لمده <strong>(6)</strong> أشهر من تاريخ <strong>${E(dmy(X.s))}</strong> إلى <strong>${E(dmy(X.e))}</strong> للشركة التالية :-</p>` +
      `<p dir="rtl" class="pa">1. ${E(X.c || '')}</p>` + (String(X.cen || '').trim() ? `<p dir="ltr" class="pc pe">${E(X.cen)}</p>` : '') +
      (parts.length ? `<p dir="rtl" class="pn">*${parts.join(' ')}</p>` : '') + '<p dir="rtl" class="pa pc"><strong>ولكم جزيل الشكر والتقدير ,,,</strong></p>' + SIG
  }
  if (t === 'entry_daily') {
    const names: { n: string, id: string }[] = (X.names || []).filter((x: any) => String(x.n || '').trim())
    const L = (a: string, e: string) => `<td dir="rtl" class="fl2"><p>${a}<br>${e}</p></td>`
    const row = (v: string, a: string, e: string) => `<tr><td colspan="2" dir="auto" class="fv2"><p>${v}</p></td>${L(a, e)}</tr>`
    const nm = names.length ? names : [{ n: '', id: '' }]
    const nrows = nm.map((x, k) => `<tr>${'' }<td dir="rtl" class="fv2"><p>${k + 1}. ${E(x.n)}</p></td><td dir="ltr" class="fi2"><p>${E(x.id)}</p></td>${k === 0 ? `<td dir="rtl" rowspan="${nm.length}" class="fl2"><p>الاسماء<br>NAMEs</p></td>` : ''}</tr>`).join('')
    const nz = (v: unknown) => E(v ?? '')
    return '<p dir="rtl" class="pt"><strong class="a">ضبط حركة خروج ودخول الشركات</strong><br><strong class="e" dir="ltr">Movement Adjust of entry and exit for companies.</strong></p>' +
      '<table class="pad"><tbody>' + row(nz(X.co), 'اسم الشركة', 'Company name') + nrows + row(nz(X.veh), 'رقم السيارة', 'Vehicle NO*') +
      row(`${E(dmy(X.ed))}<br>${nz(X.et)}`, 'زمن الدخول', 'entry TIME') + row(nz(X.aim), 'الهدف من الدخول', 'AIM FROM entry') + row(nz(X.to), 'الجهه المتجه اليها', 'HEADING TO') +
      row(`${nz(X.pn)} ${nz(X.ph)}`, 'رقم الهاتف', 'PHONE NUMBER') + row(`${E(dmy(X.xd))}<br>${nz(X.xt)}`, 'زمن الخروج', 'exit TIME') + row('', 'التوقيع', 'Signature') + '</tbody></table>' +
      '<p dir="rtl" class="pn">ملاحظة/  لا يسمح بدخول الهاتف المتحرك بغرض التصوير</p>' +
      `<table class="pa0 sg2t"><tbody><tr><td dir="rtl" class="r"><p class="pa sigd"><img class="stamp" src="/stamp.png"><strong>اعتماد المدير التنفيذي</strong><br>التوقيع:<br>التاريخ: ${E(dmy(X.dt))}</p></td><td dir="rtl" class="l"><p class="pa sigd"><strong>المسؤول المناوب بوابة القصر</strong><br>التوقيع:<br>التاريخ: ${E(dmy(X.dt))}</p></td></tr></tbody></table>`
  }
  if (t === 'visa') {
    const rows: any[] = (X.rows || []).filter((r: any) => String(r.n || '').trim()), n = rows.length
    const kind = (VISA_KINDS.find(k => k[0] === X.kind) || VISA_KINDS[0]!)[1]
    const pr2 = n > 1 ? 'بأنهم مرافقون' : (X.g === 'F' ? 'بأنها مرافقة' : 'بأنه مرافق'), pay = X.pay === 'office' ? 'مكتب سموه الكريم' : 'سموه الكريم'
    const sent = X.g === 'man' ? E(X.txt || '') : (X.g === 'pay' ? 'علماً بأنه سيتم الدفع عن طريق مكتب سموه الكريم.' : `علماً ${pr2} لعائلة الشيخ وسيتم الدفع عن طريق ${pay}.`)
    const tr = rows.map((r, i) => `<tr><td dir="rtl" class="v1"><p>${i + 1}.  ${E(r.n)}</p></td><td dir="rtl" class="v2"><p>${E(r.nat)}</p></td><td dir="ltr" class="v3"><p>${E(r.pp)}</p></td></tr>`).join('')
    return two('السيد/ خميس إبراهيم بن دخان', 'الموقر,,') + '<p dir="rtl" class="ph">مدير إدارة الشؤون الخارجية</p><p dir="rtl" class="ph">ديوان سمو الحاكم</p><p dir="rtl" class="pt16">تحية طيبة وبعد ،،، </p>' +
      `<p dir="rtl" class="pt16 pj">بناءاً على أوامر سمو الشيخ/ <strong>سعيد بن مكتوم بن راشد آل مكتوم</strong>. يرجى التكرّم بالموافقة على إصدار ${kind} (<strong>${E(X.country || '')}</strong>) لعدد (<strong>${n}</strong>) جواز سفر باسم: -</p>` +
      `<table class="pav"><tbody><tr class="vh"><td dir="rtl" class="v1"><p>الاســـــــــــــــــــــــــــــــــم</p></td><td dir="rtl" class="v2"><p>الجنسية</p></td><td dir="rtl" class="v3"><p>رقم الجواز</p></td></tr>${tr}</tbody></table>` +
      `<p dir="rtl" class="pt16">${sent}</p><p dir="rtl" class="pt18 pc"><strong>ولكم جزيل الشكر والتقدير ،،،</strong></p>` + SIG
  }
  // covid
  const rows: any[] = (X.rows || []).filter((r: any) => String(r.n || '').trim()), plural = rows.length > 1
  const l1 = `نرجو إتخاذ الإجراءات اللازمة لعمل فحص طبي <strong>(COVID-19)</strong> , وذلك ${plural ? 'للأسماء' : 'للإسم'} أدناه, علمًا ${plural ? 'بأنهم يعملون' : 'بأنه يعمل'} في قصر جبل علي التابع لسمو الشيخ/ <strong>سعيد بن مكتوم بن راشد آل مكتوم</strong>.`
  const H = ['FULL NAME (EN)', 'GENDER', 'BIRTH DATE', 'EMIRATES ID', 'NATIONALITY']
  const tr = rows.map((r, i) => `<tr><td dir="ltr" class="c1"><p>${i + 1}- ${E(String(r.n).trim().split(/\s+/).slice(0, 2).join(' ').toUpperCase())}</p></td><td dir="ltr"><p>${E(String(r.g || '').toUpperCase())}</p></td><td dir="ltr"><p>${E(dmy(r.d))}</p></td><td dir="ltr"><p>${E(r.id || '')}</p></td><td dir="ltr"><p>${E(String(r.c || '').toUpperCase())}</p></td></tr>`).join('')
  return '<p dir="rtl" class="pcv">السادة/ مركز زعبيل الصحي</p><p dir="rtl" class="pa pgr">تحية طيبة وبعد ،،،</p>' + `<p dir="rtl" class="pa pj pcl">${l1}</p>` +
    `<table class="pac"><tbody><tr class="ch">${H.map(h => `<td dir="ltr"><p>${h}</p></td>`).join('')}</tr>${tr}</tbody></table>` +
    '<p dir="rtl" class="pa pc"><strong>ولكم جزيل الشكر والتقدير ,,,</strong></p>' + SIG +
    '<p dir="rtl" class="pn pq">للإستفسار الرجاء الاتصال:<br><strong>السيد/ ربيع العوضي 0506444445</strong></p>'
}
export function paperCss(pre: string) {
  let c = `${pre} p.ph,${pre} p.pa,${pre} p.pt16,${pre} p.pt18,${pre} p.pcv,${pre} p.pn,${pre} p.pe{margin:0 0 3.5mm;font:inherit;font-size:1em;line-height:1.65}`
  c += `${pre} p.ph,${pre} p.pcv,${pre} p.pt16,${pre} p.pt18{font-weight:bold}${pre} p.pt18{text-align:center}${pre} p.pa.pgr{font-weight:bold}${pre} p.pj{text-align:justify}${pre} p.pc{text-align:center}${pre} p.pe{font-weight:bold}${pre} p.pn,${pre} p.pq{font-size:.9em}`
  c += `${pre} p.pt{text-align:center;margin:0 0 3mm;font-size:1em}${pre} p.pt .a,${pre} p.pt .e{font:inherit;font-weight:bold;font-size:1.24em;line-height:1.5}`
  c += `${pre} table.pa0{width:100%;border-collapse:collapse}${pre} table.pa0 td{border:0;padding:0;vertical-align:top}${pre} table.pa0 td.r{width:70%}${pre} table.pa0 td.l{width:30%;text-align:left}${pre} table.pa0 td p{margin:0 0 2mm}${pre} table.sg2t td{width:50%;text-align:center}${pre} table.sg2t td.l{text-align:center}`
  c += `${pre} p.sigd{position:relative;isolation:isolate;font:inherit;font-size:1em;font-weight:bold;line-height:8mm;margin:0;text-align:center}${pre} p.sigd img.stamp{position:absolute;width:30mm;opacity:.6;left:calc(50% - 15mm);top:-3mm;z-index:-1;pointer-events:none}`
  c += `${pre} table.pad{width:100%;margin:0 auto 3mm;border-collapse:collapse;table-layout:fixed}${pre} table.pad td{border:1px solid #000;padding:1.2mm 2mm;text-align:center;vertical-align:middle;font:inherit;font-size:1em;font-weight:bold;line-height:1.4}${pre} table.pad td.fl2{width:22%;font-size:.9em}${pre} table.pad td.fi2{width:30%}${pre} table.pad p{margin:0}`
  c += `${pre} table.pav{width:100%;border-collapse:collapse;table-layout:fixed;margin:0 0 3.5mm;font:inherit;font-size:1em}${pre} table.pav td{border:1px solid #000;padding:1mm 1.5mm;vertical-align:middle}${pre} table.pav td p{margin:0}${pre} table.pav td.v1{width:53%;text-align:right}${pre} table.pav td.v2{width:22%;text-align:center}${pre} table.pav td.v3{width:25%;text-align:center}${pre} table.pav tr.vh td{text-align:center;font-weight:bold}`
  c += `${pre} table.pac{direction:ltr;width:100%;border-collapse:collapse;table-layout:fixed;margin:0 0 5mm}${pre} table.pac td{border:1px solid #000;padding:.8mm 1mm;text-align:center;vertical-align:middle;font:inherit;font-weight:bold;font-size:.83em}${pre} table.pac td p{margin:0}${pre} table.pac tr.ch td{background:#d9d9d9;font-size:.76em}${pre} table.pac td.c1{text-align:left}`
  c += `${pre}:has(> div.eosb){top:44mm}${pre} div.eosb{font-size:12px;line-height:1.28}${pre} div.eosb .qr{margin-top:1mm}${pre} div.eosb .qr img{width:19mm;height:19mm}${pre} h2.eost{margin:0 0 2px;font-size:16px;text-align:center}${pre} p.eosh{font-size:12px;margin:6px 0 3px;color:#7a6500;font-weight:bold}${pre} table.eost{width:100%;border-collapse:collapse;margin:0 0 4px}${pre} table.eost td{border:1px solid #bbb;padding:3.5px 7px}${pre} table.eost td:first-child{width:62%;background:#f7f5ee}${pre} table.eost td:last-child{text-align:right}${pre} table.eost.tot td{font-weight:700;font-size:13px}${pre} div.sg{display:flex;gap:10mm;margin-top:5mm}${pre} div.sg>div{flex:1;border:1px solid #bbb;min-height:15mm;padding:5px 8px;font-size:11px;color:#444;position:relative}${pre} div.sg b{display:block}${pre} div.sg span{position:absolute;left:8px;bottom:5px;color:#888}${pre} div.sg img.sgst{position:absolute;left:50%;margin-left:-11mm;top:4mm;width:22mm;height:22mm;opacity:.9;z-index:auto}`
  return c
}
