// Letters, shared by client and server. Text and layout follow V211 (01_Code.js letterBody/certPage, 36_V123 natAr_).
// Ref format = V211's approved "Ref:JAP/OUT/<year>/<MMdd>/<serial>"; the serial starts at 0001 (user, 6:30 PM).
import { buildForm, isForm, FORM_TYPES, type FormType } from './forms'
import { isPaper, isPaperIn, PAPER_TYPES, type PaperType } from './papers'
import { eos, leaveEncashment } from './eos'
export type LetterType = 'salary_en' | 'salary_ar' | 'exp' | 'manual_en' | 'manual_ar' | 'salary_free_en' | 'salary_free_ar' | 'employment_en' | 'employment_ar' | 'eos' | 'employment_free_en' | 'employment_free_ar' | FormType | PaperType
export type LetterStatus = 'draft' | 'issued' | 'voided'
export const LETTER_TYPES: { value: LetterType, ar: string, en: string, lang: 'ar' | 'en' }[] = [
  { value: 'salary_en', ar: 'شهادة راتب (إنجليزي، لجهة/بنك)', en: 'Salary certificate (English, bank/entity)', lang: 'en' },
  { value: 'salary_ar', ar: 'شهادة راتب (عربي)', en: 'Salary certificate (Arabic)', lang: 'ar' },
  { value: 'exp', ar: 'شهادة خبرة (عربي + إنجليزي)', en: 'Experience certificate (Arabic + English)', lang: 'en' },
  { value: 'salary_free_en', ar: 'شهادة راتب لغير موظف (إنجليزي، حقول حرة)', en: 'Salary certificate, non-employee (English, free fields)', lang: 'en' },
  { value: 'salary_free_ar', ar: 'شهادة راتب لغير موظف (عربي، حقول حرة)', en: 'Salary certificate, non-employee (Arabic, free fields)', lang: 'ar' },
  { value: 'manual_ar', ar: 'خطاب يدوي (عربي)', en: 'Manual letter (Arabic)', lang: 'ar' },
  { value: 'manual_en', ar: 'خطاب يدوي (إنجليزي)', en: 'Manual letter (English)', lang: 'en' },
  { value: 'employment_en', ar: 'شهادة عمل (إنجليزي)', en: 'Employment certificate (English)', lang: 'en' },
  { value: 'employment_ar', ar: 'شهادة عمل (عربي)', en: 'Employment certificate (Arabic)', lang: 'ar' },
  { value: 'eos', ar: 'تسوية نهاية الخدمة', en: 'End-of-service settlement', lang: 'en' },
  { value: 'employment_free_en', ar: 'شهادة عمل لغير موظف (إنجليزي، حقول حرة)', en: 'Employment certificate, non-employee (English, free fields)', lang: 'en' },
  { value: 'employment_free_ar', ar: 'شهادة عمل لغير موظف (عربي، حقول حرة)', en: 'Employment certificate, non-employee (Arabic, free fields)', lang: 'ar' },
  ...FORM_TYPES.map(f => ({ value: f.value as LetterType, ar: 'نموذج: ' + f.ar, en: 'Form: ' + f.en, lang: 'ar' as const })),
  ...PAPER_TYPES.map(f => ({ value: f.value as LetterType, ar: f.ar, en: f.en, lang: 'ar' as const }))
]
export { isForm }
export const typeLabel = (t: string, l: string) => { const x = LETTER_TYPES.find(v => v.value === t); return x ? (l === 'ar' ? x.ar : x.en) : t }
export const isCert = (t: string) => ['salary_en', 'salary_ar', 'exp', 'salary_free_en', 'salary_free_ar', 'employment_en', 'employment_ar', 'employment_free_en', 'employment_free_ar'].includes(t)
export const isSalary = (t: string) => ['salary_en', 'salary_ar', 'salary_free_en', 'salary_free_ar'].includes(t)
export const isFree = (t: string) => ['salary_free_en', 'salary_free_ar', 'employment_free_en', 'employment_free_ar'].includes(t)
export const isFreeSalary = (t: string) => t === 'salary_free_en' || t === 'salary_free_ar'
export const isEmp = (t: string) => ['employment_en', 'employment_ar', 'employment_free_en', 'employment_free_ar'].includes(t)
export const isReq = (t: string) => isForm(t) || isEmp(t) || isPaperIn(t)
export const REQ_TYPES = ['passport', 'renewal', 'return', 'cancel', 'leave', 'employment_en', 'employment_ar', 'employment_free_en', 'employment_free_ar', 'entry_daily', 'covid']
// letters that carry an addressee (salary and employment certificates)
export const isAddr = (t: string) => isSalary(t) || isEmp(t)
// Addressees (clean list, V211 audit item 8). value = key stored with the letter.
export const ADDRESSEES = [
  { key: 'wm', ar: 'لمن يهمه الأمر', en: 'To whom it may concern', free: false },
  { key: 'gdrfa', ar: 'الإقامة - دبي', en: 'GDRFA Dubai', free: false },
  { key: 'bank', ar: 'بنك', en: 'Bank', free: true },
  { key: 'embassy', ar: 'سفارة / قنصلية', en: 'Embassy / Consulate', free: true },
  { key: 'other', ar: 'أخرى', en: 'Other', free: true }
]
export const GDRFA_EN = 'The General Directorate of Residency and Foreigners Affairs - Dubai'
export const refText = (year: number, mmdd: string, serial: number, series: 'OUT' | 'IN' = 'OUT') => `Ref:JAP/${series}/${year}/${mmdd}/${String(serial).padStart(4, '0')}`

const ONES = ['', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven', 'twelve', 'thirteen', 'fourteen', 'fifteen', 'sixteen', 'seventeen', 'eighteen', 'nineteen']
const TENS = ['', '', 'twenty', 'thirty', 'forty', 'fifty', 'sixty', 'seventy', 'eighty', 'ninety']
const w3 = (n: number) => { let r = ''; if (n >= 100) { r += ONES[Math.floor(n / 100)] + ' hundred'; n %= 100; if (n) r += ' and ' } if (n >= 20) r += TENS[Math.floor(n / 10)] + (n % 10 ? '-' + ONES[n % 10] : ''); else if (n) r += ONES[n]; return r }
export function words(n: number) { n = Math.round(Number(n) || 0); if (!n) return 'zero'; let r = ''; const m = Math.floor(n / 1e6), k = Math.floor((n % 1e6) / 1000), x = n % 1000; if (m) r += w3(m) + ' million '; if (k) r += w3(k) + ' thousand '; if (x) r += (r && x < 100 ? 'and ' : '') + w3(x); return r.trim() }
const AO = ['', 'واحد', 'اثنان', 'ثلاثة', 'أربعة', 'خمسة', 'ستة', 'سبعة', 'ثمانية', 'تسعة', 'عشرة', 'أحد عشر', 'اثنا عشر', 'ثلاثة عشر', 'أربعة عشر', 'خمسة عشر', 'ستة عشر', 'سبعة عشر', 'ثمانية عشر', 'تسعة عشر']
const AT = ['', '', 'عشرون', 'ثلاثون', 'أربعون', 'خمسون', 'ستون', 'سبعون', 'ثمانون', 'تسعون']
const AH = ['', 'مائة', 'مائتان', 'ثلاثمائة', 'أربعمائة', 'خمسمائة', 'ستمائة', 'سبعمائة', 'ثمانمائة', 'تسعمائة']
const a3 = (n: number) => { const p: string[] = []; if (n >= 100) { p.push(AH[Math.floor(n / 100)]!); n %= 100 } if (n >= 20) { const u = n % 10; if (u) p.push(AO[u]!); p.push(AT[Math.floor(n / 10)]!) } else if (n) p.push(AO[n]!); return p.join(' و') }
export function awords(n: number) { n = Math.round(Number(n) || 0); if (!n) return 'صفر'; const k = Math.floor(n / 1000), x = n % 1000, p: string[] = []; if (k) p.push(k === 1 ? 'ألف' : k === 2 ? 'ألفان' : k <= 10 ? a3(k) + ' آلاف' : a3(k) + ' ألف'); if (x) p.push(a3(x)); return p.join(' و') }
const NAT: Record<string, string> = { 'bangladesh': 'بنغلاديشي', 'botswana': 'بوتسواني', 'brazil': 'برازيلي', 'canada': 'كندي', 'china': 'صيني', 'cuba': 'كوبي', 'egypt': 'مصري', 'ethiopia': 'إثيوبي', 'germany': 'ألماني', 'india': 'هندي', 'iran': 'إيراني', 'jordan': 'أردني', 'kenya': 'كيني', 'lebanon': 'لبناني', 'lithuania': 'ليتواني', 'morocco': 'مغربي', 'nepal': 'نيبالي', 'nigeria': 'نيجيري', 'pakistan': 'باكستاني', 'philippines': 'فلبيني', 'russia': 'روسي', 'slovakia': 'سلوفاكي', 'somalia': 'صومالي', 'spain': 'إسباني', 'sri lanka': 'سريلانكي', 'sudan': 'سوداني', 'syria': 'سوري', 'turkey': 'تركي', 'u s a': 'أمريكي', 'usa': 'أمريكي', 'united states': 'أمريكي', 'uganda': 'أوغندي', 'united arab emirates': 'إماراتي', 'yemen': 'يمني', 'united kingdom': 'بريطاني', 'uk': 'بريطاني', 'palestine': 'فلسطيني', 'iraq': 'عراقي', 'eritrea': 'إريتري', 'ghana': 'غاني', 'cameroon': 'كاميروني', 'tanzania': 'تنزاني' }
export const natAr = (v: string) => { const s = String(v ?? '').trim(); return NAT[s.toLowerCase().replace(/\s+/g, ' ')] || s }
const MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']
export const hdate = (iso: string | null | undefined) => { const p = String(iso || '').slice(0, 10).split('-'); return p.length < 3 ? '' : `${p[2]}/${p[1]}/${p[0]}` }
export const dmy = (iso: string | null | undefined) => { const p = String(iso || '').slice(0, 10).split('-'); return p.length === 3 ? `${p[2]}/${p[1]}/${p[0]}` : '' }
export const dubaiToday = () => new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Dubai' })
const nf = (n: number) => Number(n).toLocaleString('en-US', { maximumFractionDigits: 0 })
const E = (s: unknown) => String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')

export type LetterEmp = { file_no: string, name_en: string, name_ar: string | null, job_title: string | null, job_title_ar?: string | null, basic_salary?: number | null, nationality: string | null, passport_no: string | null, join_date: string | null, total_salary: number | null, status?: string }
export type LetterInput = { type: LetterType, emp: LetterEmp, addressee: string, addresseeOther?: string, passportNo?: string, gender?: 'm' | 'f', cancelledOn?: string | null, extra?: Record<string, string> }
// The editable body (what the office edits inside the page). Letterhead, date, ref and QR are added around it.
export function buildBody(i0: LetterInput): string {
  const b = buildBody0(i0)
  if (!isEmp(i0.type)) return b
  const ar = i0.type === 'employment_ar' || i0.type === 'employment_free_ar'
  return '<p dir="rtl" class="ac"><strong>شهادة عمل / إثبات عمل</strong><br><span dir="ltr"><strong>Employment Certificate / Proof of Employment</strong></span></p>' + b
}
function buildBody0(i0: LetterInput): string {
  const FREE_MAP: Record<string, LetterType> = { salary_free_en: 'salary_en', salary_free_ar: 'salary_ar', employment_free_en: 'employment_en', employment_free_ar: 'employment_ar' }
  const i1: LetterInput = isFree(i0.type) ? { ...i0, type: FREE_MAP[i0.type]! } : i0
  const emp = isEmp(i1.type)
  const i: LetterInput = emp ? { ...i1, type: i1.type === 'employment_en' ? 'salary_en' : 'salary_ar' } : i1
  if (i.type === 'manual_en') return '<p></p>' + `<p class="sig"><img class="stamp" src="/stamp.png"><strong>Rabee Ahmad Al Awadhi</strong><br><br>Executive Manager</p>`
  if (i.type === 'manual_ar') return '<p dir="rtl"></p>' + `<p dir="rtl" class="sig"><img class="stamp r" src="/stamp.png"><strong><span style="font-size:18px">المدير التنفيذي</span></strong></p><p dir="rtl" class="sig2"><strong><span style="font-size:28px">ربيع أحمد ربيع العوضي</span></strong></p>`
  if (isForm(i.type)) return buildForm(i.type as FormType, i.emp, i.extra || {})
  if (i.type === 'eos') {
    // Layout and labels follow V211's eosDocHtml exactly (his 11:02 PM decision); IN ref, letterhead and QR are added around the body as always.
    const X = i.extra || {}, e = i.emp, nameEn = E(e.name_en || '')
    const r = eos(String(e.join_date).slice(0, 10), String(X.end || '').slice(0, 10), Number(X.unpaid || 0), Number(X.basic || e.basic_salary || 0))
    const ld = Number(X.leave_days ?? 0), lv = leaveEncashment(Number(X.basic || e.basic_salary || 0), ld)
    const gross = Number(e.total_salary || 0)
    const n2 = (v: number) => String(Math.round((v + Number.EPSILON) * 100) / 100)
    const row = (a: string, v: string) => `<tr><td>${a}</td><td>${E(v)}</td></tr>`
    return `<h2 class="eost">End of Service Entitlements Statement</h2>` +
      `<p class="eosh">Enter End of Service Details</p>` +
      `<table class="eost"><tbody>${row('Employee', `${nameEn} (${E(e.file_no || '')})`)}${row('Employee Hire Date', dmy(String(e.join_date).slice(0, 10)))}${row('Employee Termination Date', dmy(String(X.end || '').slice(0, 10)))}${row('Unpaid Leave Days', String(Number(X.unpaid || 0)))}${gross ? row('Gross Salary', n2(gross)) : ''}${row('Basic Salary', n2(Number(X.basic || e.basic_salary || 0)))}${ld > 0 ? row('Remaining Leave Days', ld > 60 ? 'capped at 60 days' : String(ld)) : ''}</tbody></table>` +
      `<p class="eosh">Results Details</p>` +
      `<table class="eost"><tbody>${row('Employee Termination Date (After Deducting Unpaid Leave Days)', dmy(r.terminationAfterUnpaid))}${row('Period By Months', n2(r.months))}${row('Period 1', n2(r.period1))}${row('Period 2', n2(r.period2))}${row('Value For Period 1', n2(r.value1))}${row('Value For Period 2', n2(r.value2))}${row('Total Value', n2(r.total))}${row('Maximum End of Service Will Not Exceed: 24 Months X Basic Salary', n2(r.final))}</tbody></table>` +
      `<table class="eost tot"><tbody>${row('FINAL RESULT (provisional, for review)', n2(r.final))}</tbody></table>` +
      (ld > 0 ? `<table class="eost"><tbody>${row(`Remaining Leave Payout: ${lv.days} days (max 60) x Basic Salary x 12 / 365`, n2(lv.amount))}${row('End of Service + Leave Payout (provisional)', (Math.round((r.final + lv.amount) * 100) / 100).toFixed(2))}</tbody></table>` : '') +
      `<table class="sgt"><tbody><tr><td><b>Executive Manager Approval</b><br><img class="sgst" src="/stamp.png"><br><span class="sgl">Office Stamp</span></td><td><b>For Office Use: Delivery &amp; Receipt</b></td></tr></tbody></table>`
  }
  const e = i.emp, G = Number(e.total_salary) || 0
  const nameEn = E((e.name_en || '').toUpperCase()), nameAr = E(e.name_ar || e.name_en), jobEn = E(e.job_title || ''), nat = E(e.nationality || '')
  const pp = E(i.passportNo || e.passport_no || '')
  const wm = i.addressee === 'wm', gr = i.addressee === 'gdrfa'
  const ent = String(i.addresseeOther || '').split(' · '), entEn = E(ent[0] || ''), entAr = E(ent[1] || ent[0] || '')
  const rowT = (a: string, v: string) => !String(v || '').replace(/<[^>]*>|&nbsp;|\s/g, '') ? '' : `<tr><td>${a}</td><td>:</td><td><strong>${v}</strong></td></tr>`
  if (i.type === 'salary_en') {
    const f = i.gender === 'f', pr = f ? 'she' : 'he', pos = f ? 'her' : 'his'
    const bk = wm ? 'To Whom It May Concern' : gr ? E(GDRFA_EN) : entEn
    const bkAr = wm ? 'لمن يهمه الأمر' : gr ? 'الإدارة العامة للإقامة وشؤون الأجانب - دبي' : entAr
    return `<p>${wm ? '' : 'TO: '}<strong>${bk}</strong>${wm || gr ? ` / <strong dir="rtl">${bkAr}</strong>` : ''}</p>${emp ? enEmpPara(f, e, nameEn, pp) : `<p>This is to certify that the following person is under the sponsorship of Jebel Ali Palace office and ${pr} is holding the position:</p>`}` +
      `${emp ? '' : `<table class="plain"><tbody>${rowT('Name', nameEn)}${rowT('Nationality', nat)}${rowT('Passport No.', pp)}${rowT('Position', jobEn)}${rowT('Place of work', 'JEBEL ALI PALACE DUBAI. U A E')}${rowT('Hire Date', hdate(e.join_date))}${rowT('Gross monthly salary', `(${nf(G)}) AED<br>(${words(G)} dirhams)`)}</tbody></table>`}` +
      `${emp ? '' : '<p>Accommodation, Food, and transportation allowance are provided.</p>'}<p>This certificate has been issued upon ${pos} request, to be submitted to <strong>${wm ? 'whom it may concern' : bk}</strong> without any commitment on our part to third parties.</p><p>Kind regards,</p><p class="sig"><img class="stamp" src="/stamp.png"><strong>Rabee Ahmad Al Awadhi</strong><br><br>Executive Manager</p>`
  }
  if (i.type === 'salary_ar') {
    const ato = wm ? '<strong>إلى من يهمه الأمر / To Whom It May Concern</strong>' : gr ? '<strong>السادة/ الإدارة العامة للإقامة وشؤون الأجانب</strong><br>دبي.' : `<strong>السادة/ ${entAr} المحترمين</strong>`
    return `<p dir="rtl" class="ac">${ato}</p><p dir="rtl" class="ac">تحية طيبة وبعد ,,,</p>` +
      (emp ? arEmpPara(i.gender === 'f', e, nameAr, pp) : `<p dir="rtl" class="ac big">يشهد مكتب قصر جبل علي التابع لسمو الشيخ/ سعيد بن مكتوم بن راشد آل مكتوم، بأن ${i.gender === 'f' ? 'السيدة' : 'السيد'}/ <strong>${nameAr}</strong>، ${pp || e.nationality ? `يحمل جواز سفر ${E(natAr(e.nationality || ''))}${pp ? ` رقم (<strong>${pp}</strong>)` : ''} ` : ''}يعمل لدينا بوظيفة <strong>${E(e.job_title_ar || e.job_title || '')}</strong>${emp ? '.' : `، ويتقاضى راتب شهري وقدره (<strong>${nf(G)}</strong>) ${awords(G)} درهم إماراتي فقط لا غير، وأن سموه الكريم يتكفل بالسكن والمواصلات.`}</p>`) +
      `<p dir="rtl" class="ac">• وقد أعطيت ${emp && i.gender === 'f' ? 'لها' : 'له'} هذه الشهادة بناءً على طلب${emp && i.gender === 'f' ? 'ها' : 'ه'} لتقديمها إلى من يهمه الأمر دون أدنى مسؤولية من قبلنا تجاه الغير.</p><p dir="rtl" class="ac">ولكم جزيل الشكر والتقدير ,,,</p><p dir="rtl" class="sig"><img class="stamp r" src="/stamp.png"><strong><span style="font-size:18px">المدير التنفيذي</span></strong></p><p dir="rtl" class="sig2"><strong><span style="font-size:28px">ربيع أحمد ربيع العوضي</span></strong></p>`
  }
  // exp: Arabic + English side by side (borderless 2-cell table), as V211
  const end = i.cancelledOn || dubaiToday(), hf = dmy(e.join_date), ef = dmy(end)
  const hfa = hf, efa = ef
  return `<p class="exptitle" style="text-align:center"><span dir="rtl"><strong>شهادة خبرة</strong></span><br><strong>Experience Certificate</strong></p>` +
    `<table class="plain"><tbody><tr><td><p>Jebel Ali Palace Office certifies that <strong>${nameEn}</strong> was employed by (Jebel Ali Palace Office) as (<strong>${jobEn.toUpperCase()}</strong>) for the period from <strong>${hf}</strong> till <strong>${ef}</strong></p><p>This Certificate is issued at the request of the employee without any commitment on our part to third parties.</p><p>Kind Regards,</p></td>` +
    `<td><p dir="rtl">يشهد مكتب قصر جبل علي بأن ${i.gender === 'f' ? 'السيدة' : 'السيد'} <strong>${nameAr}</strong> قد عمل لدى (مكتب قصر جبل علي) بوظيفة (<strong>${E(e.job_title_ar || e.job_title || '')}</strong>) اعتبارًا من تاريخ <strong>${hfa}</strong> حتى&nbsp;<strong>${efa}</strong></p><p dir="rtl">وقد أعطيت له هذه الشهادة بناء على طلبه دون أدنى مسؤولية من قبلنا تجاه الغير.</p><p dir="rtl">وتفضلوا بقبول فائق الاحترام،</p></td></tr></tbody></table>`
}

// Arabic employment certificate sentence (approved by the user 08/12/2026): file number, "since" hire date, "still on the job until the date of this certificate". Empty fields are left out.
function arEmpPara(f: boolean, e: LetterEmp, nameAr: string, pp: string): string {
  const nat = E(natAr(e.nationality || '')), job = E(e.job_title_ar || e.job_title || ''), hd = hdate(e.join_date), fileNo = E(e.file_no || '')
  const ppPart = pp || e.nationality ? `يحمل جواز سفر ${nat}${pp ? ` رقم (<strong>${pp}</strong>)` : ''}` : ''
  const filePart = fileNo ? `${ppPart ? 'ورقم' : 'رقم'} ${f ? 'ملفها' : 'ملفه'} (<strong>${fileNo}</strong>)` : ''
  const ids = [ppPart, filePart].filter(Boolean).join('، ')
  return `<p dir="rtl" class="ac big aj">يشهد مكتب قصر جبل علي التابع لسمو الشيخ/ سعيد بن مكتوم بن راشد آل مكتوم، بأن ${f ? 'السيدة' : 'السيد'}/ <strong>${nameAr}</strong>${ids ? '، ' + ids : ''}، يعمل لدينا بوظيفة <strong>${job}</strong>${hd ? ` منذ تاريخ <strong dir="ltr">${hd}</strong>` : ''}، و${f ? 'لا تزال على رأس عملها' : 'لا يزال على رأس عمله'} حتى تاريخ هذه الشهادة.</p>`
}

// English employment certificate sentence: mirrors the approved Arabic one (file number, "since" hire date, still in service until the date of the certificate). Empty fields are left out.
function enEmpPara(f: boolean, e: LetterEmp, nameEn: string, pp: string): string {
  const nat = E(e.nationality || ''), job = E(e.job_title || ''), hd = hdate(e.join_date), fileNo = E(e.file_no || '')
  const ids = [nat || pp ? `holding ${nat ? nat + ' ' : ''}passport${pp ? ' no. <strong>' + pp + '</strong>' : ''}` : '', fileNo ? `file no. <strong>${fileNo}</strong>` : ''].filter(Boolean).join(', ')
  return `<p>This is to certify that ${f ? 'Ms.' : 'Mr.'} <strong>${nameEn}</strong>${ids ? ', ' + ids : ''}, ${f ? 'has been working' : 'has been working'} with us as <strong>${job}</strong>${hd ? ` since <strong>${hd}</strong>` : ''} and is still in service as of the date of this certificate.</p>`
}

// Render-time wording corrections for letters already issued with the old
// template (database body_html is never rewritten): the addressee is
// "To Whom It May Concern" and the bilingual employment title is Arabic
// first, English underneath, in both language versions.
export function normalizeLetterHtml(html: string): string {
  if (!html) return html
  return html
    .replace(/<strong>Whom It May Concern<\/strong>/g, '<strong>To Whom It May Concern</strong>')
    .replace(/\/ Whom It May Concern/g, '/ To Whom It May Concern')
    .replace(/<p([^>]*)><strong>Employment Certificate \/ Proof of Employment<\/strong><br\s*\/?><span dir="rtl"><strong>شهادة عمل \/ إثبات عمل<\/strong><\/span><\/p>/g,
      '<p dir="rtl" class="ac"><strong>شهادة عمل / إثبات عمل</strong><br><span dir="ltr"><strong>Employment Certificate / Proof of Employment</strong></span></p>')
}
