import { paperCss } from './papers'
// Request forms ported from V211 (01_Code.js ftab/ftitle/fsign/formBody + V42 spacing patches). Tables keep V211's inline styles.
const dmy = (iso: string | null | undefined) => { const p = String(iso || '').slice(0, 10).split('-'); return p.length === 3 ? `${p[2]}/${p[1]}/${p[0]}` : '' }
const dubaiToday = () => new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Dubai' })
export type FormType = 'passport' | 'renewal' | 'return' | 'cancel' | 'leave'
export const FORM_TYPES: { value: FormType, ar: string, en: string }[] = [
  { value: 'passport', ar: 'تسلم جواز سفر', en: 'Passport hand over' },
  { value: 'renewal', ar: 'طلب إقامة', en: 'Residence request' },
  { value: 'return', ar: 'إشعار عودة موظف', en: 'Employee return notice' },
  { value: 'cancel', ar: 'طلب إلغاء إقامة', en: 'Residence cancellation' },
  { value: 'leave', ar: 'طلب إجازة دورية', en: 'Leave request' }
]
export const isForm = (t: string) => FORM_TYPES.some(x => x.value === t)
// extra inputs per form (V211 "X" object). kind: d = date
export const FORM_FIELDS: Record<FormType, { key: string, ar: string, en: string, kind?: 'd' | 'sel' | 'emp' | 'airport', opts?: [string, string, string][] }[]> = {
  passport: [{ key: 'start', ar: 'تاريخ تسلم جواز السفر', en: 'Start date', kind: 'd' }, { key: 'purpose', ar: 'الهدف من التسلم', en: 'Handover for' }, { key: 'phone', ar: 'رقم الهاتف', en: 'Phone number' }, { key: 'end', ar: 'تاريخ الإرجاع', en: 'End date', kind: 'd' }, { key: 'dest', ar: 'الوجهة (تظهر قبل رقم الجواز)', en: 'Destination (printed before the passport number)' }],
  renewal: [{ key: 'rtype', ar: 'نوع الطلب', en: 'Request type', kind: 'sel', opts: [['1', '1. جديد NEW', '1. NEW'], ['2', '2. تجديد RENEW', '2. RENEW'], ['3', '3. نقل إقامة إلى جواز جديد', '3. Transfer residence to new passport']] }, { key: 'duration', ar: 'مدة الصلاحية (سنوات)', en: 'Expiry duration (years)' }, { key: 'phone', ar: 'رقم الهاتف', en: 'Phone number' }],
  return: [{ key: 'start', ar: 'تاريخ السفر', en: 'Start of leave', kind: 'd' }, { key: 'end', ar: 'تاريخ العودة', en: 'End date', kind: 'd' }, { key: 'phone', ar: 'رقم الهاتف', en: 'Phone number' }, { key: 'workplace', ar: 'مكان العمل', en: 'Work place' }],
  cancel: [{ key: 'cdate', ar: 'تاريخ الإلغاء', en: 'Cancel date', kind: 'd' }, { key: 'salary', ar: 'الراتب', en: 'Salary' }, { key: 'ticket', ar: 'طلب تذكرة', en: 'Ticket request' }, { key: 'sector', ar: 'جهة السفر', en: 'Sector' }, { key: 'notes', ar: 'ملاحظات', en: 'Notes' }],
  leave: [{ key: 'ltype', ar: 'سبب الإجازة', en: 'Leave type', kind: 'sel', opts: [['annual', 'إجازة سنوية', 'Annual leave'], ['sick', 'إجازة مرضية', 'Sick leave'], ['unpaid', 'إجازة بدون راتب', 'Unpaid leave'], ['emergency', 'إجازة اضطرارية', 'Emergency']] }, { key: 'start', ar: 'من تاريخ', en: 'From', kind: 'd' }, { key: 'end', ar: 'إلى تاريخ', en: 'To', kind: 'd' }, { key: 'dept', ar: 'القسم', en: 'Department' }, { key: 'dest', ar: 'جهة السفر', en: 'Travel destination', kind: 'airport' }, { key: 'adv', ar: 'راتب الإجازة مطلوب', en: 'Leave salary required', kind: 'sel', opts: [['', '-', '-'], ['1', 'نعم', 'Yes'], ['0', 'لا', 'No']] }, { key: 'tk', ar: 'تذكرة مطلوبة', en: 'Ticket required', kind: 'sel', opts: [['', '-', '-'], ['1', 'نعم', 'Yes'], ['0', 'لا', 'No']] }, { key: 'incharge', ar: 'المسؤول عن العمل أثناء الإجازة', en: 'In charge during leave', kind: 'emp' }]
}
const E = (s: unknown) => String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
const sh = (v?: string | null) => (v ? dmy(v) : '')
// Per-type V42 spacing, applied through CSS classes (the letter editor keeps classes, not inline styles). Values are V211's.
const SP: Record<FormType, { tm: number, tbm: number, h: number, bh: number, sm: number, pad: string, fs: string }> = {
  passport: { tm: 10, tbm: 5.5, h: 12.7, bh: 15.7, sm: 4, pad: '1.5mm 4mm', fs: '9.5pt' },
  renewal: { tm: 10, tbm: 5.5, h: 18, bh: 23, sm: 0, pad: '3mm 4mm', fs: '10.5pt' },
  return: { tm: 10, tbm: 5.5, h: 18, bh: 23, sm: 0.5, pad: '3mm 4mm', fs: '10.5pt' },
  leave: { tm: 0, tbm: 0, h: 0, bh: 0, sm: 0, pad: '0', fs: '10pt' },
  cancel: { tm: 10.3, tbm: 4.3, h: 8.4, bh: 15, sm: 0.5, pad: '1mm 3mm', fs: '9pt' }
}
export function formCss(pre: string) {
  let c = `${pre} .ftt{text-align:center;margin:0;font-family:Calibri,Carlito,Arial,sans-serif}${pre} .ftt .a{font-size:13pt}${pre} .ftt .e{font-size:9.5pt}`
  c += `${pre} td{overflow-wrap:anywhere;word-break:break-word}`
  c += `${pre} table.fx{width:88%;border-collapse:collapse;font-family:Calibri,Carlito,Arial,sans-serif;table-layout:fixed;margin-left:auto;margin-right:auto}${pre} table.fx td{border:1px solid #000;text-align:center;vertical-align:middle;font-weight:bold;padding:0 1.5mm}${pre} table.fx td.fv{width:84%}${pre} table.fx td.fl{width:16%;font-size:7.5pt}${pre} table.fx td>p{margin:0}${pre} table.fx tr.big td.fv{font-size:15pt}`
  c += `${pre} .hl{background-color:#c9c9c9}${pre} p.fsig{position:relative;isolation:isolate;height:52mm;width:61mm;margin-left:0;margin-right:auto;text-align:center;font:bold 10.5pt/8mm Calibri,Carlito,Arial,sans-serif;padding-top:11mm;box-sizing:border-box}${pre} p.fsig .fdate{display:inline-block;margin-top:9mm}${pre} p.fsig img.stamp{position:absolute;left:calc(50% - 15mm);top:0;width:30mm;opacity:.6;z-index:-1;pointer-events:none}`
  for (const [k, v] of Object.entries(SP)) {
    c += `${pre} .ftt.${k}.first{margin-top:${v.tm}mm}${pre} table.fx.${k}{margin-top:${v.tbm}mm}${pre} table.fx.${k} td.fv{padding:${v.pad};font-size:${v.fs}}${pre} table.fx.${k} tr{height:${v.h}mm}${pre} table.fx.${k} tr.big{height:${v.bh}mm}${pre} p.fsig.${k}{margin-top:${v.sm + 6}mm}`
  }
  c += `${pre} table.fx.cancel td.fv{font-size:9pt}${pre} table.fx.cancel tr.big td.fv{font-size:12pt}${pre} table.fx.cancel td.fl{font-size:6.5pt}${pre} table.fx.cancel td.fv .n{font-size:6.5pt}`
  c += `${pre} table.fx.cancel td.c1{width:15.12%}${pre} table.fx.cancel td.c2{width:10.08%;font-size:6.5pt}${pre} table.fx.cancel td.c3{width:58.8%}${pre} table.fx.cancel td.fv{width:auto}`
  c += `${pre} p.lv{margin:0 0 4.4mm;font-family:Calibri,Carlito,Arial,sans-serif;font-size:10pt;direction:ltr;text-align:left}${pre} p.lv.c{text-align:center}${pre} p.lv.t{text-align:center;font-size:13pt;font-weight:bold;margin:6mm 0 6mm}${pre} p.lv.g{margin-top:6mm}${pre} p.lv.hr2{border-bottom:1px solid #000;padding-bottom:3mm}${pre} .lv .fr{float:right}${pre} .lv .hl{padding:0 2px}`
  return c + paperCss(pre)
}
function ftab(rows: (string | number)[][], t: FormType) {
  return `<table class="fx ${t}"><tbody>` + rows.map(r => `<tr${r[3] ? ' class="big"' : ''}><td class="fv" dir="auto">${r[0]}</td><td class="fl" dir="rtl">${r[1]}<br>${r[2]}</td></tr>`).join('') + '</tbody></table>'
}
const ftitle = (ar: string, en: string, t: FormType) => `<p class="ftt ${t} first"><strong class="a" dir="rtl">${ar}</strong><br><strong class="e">${en}</strong></p>`
const fsign = (t: FormType) => `<p class="fsig ${t}" dir="rtl"><img class="stamp" src="/stamp.png">المدير التنفيذي<br><br><br>التوقيع:<br>التاريخ: ${dubaiToday().split('-').reverse().join('/')}</p>`
export function buildForm(t: FormType, e: any, X: Record<string, string>): string {
  const nm = E(String(e.name_en || '').toUpperCase()), na = E(e.name_ar || ''), fn = E(e.file_no), pp = E(e.passport_no || ''), ph = E(X.phone || '')
  const job = e.job_title || ''
  if (t === 'passport') return ftitle('تسلم جواز سفر', 'PASSPORT HAND OVER', t) + ftab([[fn, 'ملف رقم', 'FILE NO'], [na || nm, 'الاسم', 'NAME', 1], [E(sh(X.start)), 'تاريخ تسلم جواز السفر', 'START DATE', 1], [E(X.purpose || ''), 'الهدف من التسلم', 'HANDOVER FOR'], ['تسلم باليد<br>PERSON', '', 'HEADING TO'], [ph, 'رقم الهاتف', 'PHONE NUMBER'], [E(sh(X.end)), 'تاريخ الارجاع', 'END DATE', 1], [E((X.dest || '') + ' ' + (e.passport_no || '')), 'رقم الجواز', 'PASSPORT NUMBER']], t) + fsign(t)
  if (t === 'renewal') {
    const rt = String(X.rtype || '2'), hl = (k: string, l: string) => `<span dir="rtl">${rt === k ? `<strong>☑ ${l}</strong>` : `☐ ${l}`}</span>`, yr = E(X.duration || '2')
    return ftitle('طلب اقامة', 'RESIDENCE REQUEST', t) + ftab([[fn, 'ملف رقم', 'FILE NO'], [na + '<br>' + nm, 'الاسم', 'NAME', 1], [pp, 'رقم الجواز', 'PASSPORT NUMBER'], [E(job + '—Palace'), 'مكان العمل', 'PLACE OF WORK'], [`${hl('1', '1. جديد NEW')} &nbsp;&nbsp; ${hl('2', '2. تجديد RENEW')} &nbsp;&nbsp; ${hl('3', '3. نقل اقامة الى جواز جديد')}`, 'نوع الطلب', 'REQUEST TYPE'], [yr + ' سنوات ' + yr + ' YEARS', 'مدة الصلاحية', 'EXPIRY DURATION'], [(na.split(' ')[0] || '') + ' ' + ph, 'رقم الهاتف', 'PHONE NUMBER']], t) + fsign(t)
  }
  if (t === 'return') return ftitle('اشعار عودة موظف', 'employee return', t) + ftab([[fn, 'ملف رقم', 'FILE NO'], [na || nm, 'الاسم', 'NAME', 1], [E(sh(X.start)), 'تاريخ السفر', 'START leave', 1], [ph, 'رقم الهاتف', 'PHONE NUMBER'], [E(sh(X.end)), 'تاريخ العودة', 'END DATE', 1], [E(X.workplace || ''), 'مكان العمل', 'Work place']], t) + fsign(t)
  if (t === 'leave') {
    const lt = X.ltype || 'annual', o = (on: boolean, l: string) => on ? `<strong>☑ ${l}</strong>` : `☐ ${l}`
    const emg = lt === 'emergency'
    const u = (v?: string) => v ? `<strong>${E(v)}</strong>` : '________'
    const destLine = (X.tk === '0' || emg) ? '' : `<p class="lv">Travel Destination: Dubai <span dir="rtl">/ دبي</span> ←→ ${u(X.dest)} <span dir="rtl">/ جهة السفر</span></p>`
    const sd = String(X.start || '').split('-'), ed = String(X.end || '').split('-'), now = dubaiToday().split('-').reverse()
    const dd = X.start && X.end ? Math.round((new Date(X.end).getTime() - new Date(X.start).getTime()) / 864e5) + 1 : 0
    const D = (a: string[], i: number, d: string) => a.length === 3 ? a[i] : d
    return `<p class="lv t"><span dir="rtl">طلب اجازة دورية</span> Leave Request Form</p>` +
      `<p class="lv">Date: &nbsp; ${now[0]} &nbsp;/ ${now[1]} /${now[2]} <span class="fr" dir="rtl">التاريخ/</span></p>` +
      `<p class="lv">Employee Name: ${u(String(e.name_en || '').toUpperCase())} ___________${fn}___________ <span dir="rtl">${na} _الاسم / _</span></p>` +
      `<p class="lv">Department: _____${u(X.dept || String(e.work_place_en || 'Palace').replace(/^Jebel Ali /, ''))}__________ <span class="fr" dir="rtl">القسم / _</span></p>` +
      `<p class="lv g">Reason for requested leave: (please tick appropriate leave) <span class="fr" dir="rtl">سبب طلب الاجازة</span></p>` +
      `<p class="lv c">${o(lt === 'annual', 'Annual leave')} &nbsp;&nbsp;&nbsp; ${o(lt === 'sick', 'Sick leave')}<br>${o(lt === 'unpaid', 'Unpaid leave')} &nbsp;&nbsp;&nbsp; ${o(lt === 'emergency', 'Emergency')}</p>` +
      `<p class="lv">Other: ______<span dir="rtl">${lt === 'emergency' ? 'اجازة اضطرارية' : 'اجازة دورية'}</span>_______</p>` +
      destLine +
      `<p class="lv">Date Requested: From_${D(sd, 2, '__')}_/__${D(sd, 1, '__')}__/__${D(sd, 0, '____')}__TO__${D(ed, 2, '__')}__/__${D(ed, 1, '__')}__/___${D(ed, 0, '____')}___ (Total Days: ${dd ? `<strong>${dd}</strong>` : '__'})</p>` +
      `<p class="lv">Leave salary required: ${o(X.adv === '1', 'Yes')} &nbsp;&nbsp;&nbsp; ${o(X.adv === '0', 'No')}${emg ? '' : ` &nbsp;/ Ticket &nbsp;Required: ${o(X.tk === '1', 'Yes')} ${o(X.tk === '0', 'No')}`}</p>` +
      `<p class="lv hr2">In charge Name and Signature: __________<span dir="rtl">${E(X.incharge || 'مكتب القصر')}</span>___________</p>` +
      `<p class="lv c"><strong>For office use</strong></p>` +
      `<p class="lv">Leave Salary: ________________ --------------- ____________________<span class="fr" dir="rtl">راتب مقدم</span></p>` +
      `<p class="lv">Executive Manager: RABEE AHMAD RABEE ALAWADHI <span class="fr" dir="rtl">المدير التنفيذي/ ربيع احمد ربيع العوضي</span></p>` +
      `<p class="lv">Signature: _________________________________________________<span class="fr" dir="rtl">التوقيع</span></p>`
  }
  // cancel (V211 layout: first row nests file no + salary)
  const cd = E(sh(X.cdate)), sal = E(X.salary || (e.total_salary ? String(Math.round(Number(e.total_salary))) : ''))
  const cr = (v: string, a1: string, e1: string, big?: number) => `<tr${big ? ' class="big"' : ''}><td class="fv" colspan="3" dir="auto">${v}</td><td class="fl" dir="rtl">${a1}<br>${e1}</td></tr>`
  return `<p class="ftt cancel first"><strong class="a"><span dir="rtl">طلب الغاء اقامة</span> &nbsp; CANCELLATION VISA FORM &nbsp; ----</strong></p>` +
    `<table class="fx cancel"><tbody><tr><td class="c1">${sal}</td><td class="c2" dir="rtl">الراتب<br>SALARY</td><td class="c3">${fn}</td><td class="fl" dir="rtl">ملف رقم<br>FILE NO</td></tr>` +
    cr(na + '<br>' + nm, 'الاسم', 'NAME', 1) + cr(E(e.nationality || ''), 'الجنسية', 'NATIONALITY') + cr(E('Palace Office --- ' + job.toUpperCase()), 'مكان العمل', 'WORK PLACE') + cr(pp, 'رقم الجواز', 'PASSPORT NUMBER') + cr(cd, 'تاريخ الالغاء', 'CANCEL DATE') + cr(E(sh(e.join_date)), 'تاريخ التعيين', 'JOINING DATE') + cr(E(X.ticket || 'No'), 'طلب تذكرة', 'TICKET REQUEST') + cr(E(X.sector || ''), 'جهة السفر', 'SECTOR') + cr(E(X.notes || ''), 'ملاحظات', 'NOTES') + '</tbody></table>' + fsign('cancel')
}
