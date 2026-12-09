// Branded employee-file print sheet (item 10, user Dec 9 2026): letterhead top/foot on every
// page via thead/tfoot so Chrome repeats them. Shared by the in-page print button and the
// directly-openable /employees/sheet route (for headless verification and PDF saving).
import { typeLabel } from '../../shared/letters'

export function buildEmpSheetHtml(d: any, ar: boolean, t: (k: string) => string, fileNo: string, hasPhoto: boolean): string {
  const dates = ['passport_expiry', 'emirates_id_expiry', 'visa_expiry', 'date_of_birth', 'join_date']
  const grpIds = ['passport_no', 'passport_issue', 'emirates_id_no', 'residence_file_no', 'passport_expiry', 'emirates_id_expiry', 'visa_expiry', 'visa_from', 'phone_dubai', 'phone_home']
  const salFallback = (k: string) => { const h = (d?.salary_history || [])[0]; return h ? h[k] : '' }
  const val = (k: string) => { let v = d?.[k]; if ((v === null || v === undefined || v === '') && (k === 'basic_salary' || k === 'total_salary')) v = salFallback(k); if (v === null || v === undefined || v === '') return '—'; if (dates.includes(k)) { const s = String(v).slice(0, 10); return s.slice(8, 10) + '/' + s.slice(5, 7) + '/' + s.slice(0, 4) } if (k === 'status') return t('emp.' + v); if (k === 'gender') return t(v === 'f' ? 'emp.female' : 'emp.male'); if (k.endsWith('salary')) return Number(v).toLocaleString('en-US', { minimumFractionDigits: 2 }); return v }
  const row = (a: string, b: string) => '<tr><td style="padding:5px 10px;border:1px solid #B9B29C;color:#666;width:38%;font-size:12px">' + a + '</td><td style="padding:5px 10px;border:1px solid #B9B29C;font-weight:700;font-size:12.5px">' + (b || '—') + '</td></tr>'
  const grp = (t2: string, rows: string) => '<div style="margin-top:5mm"><div style="background:#1b2a4a;color:#fff;font-weight:700;font-size:12.5px;padding:2.5mm 4mm;border-radius:2mm">' + t2 + '</div><table style="border-collapse:collapse;width:100%;margin-top:1.5mm">' + rows + '</table></div>'
  const nm = (ar && d.name_ar ? d.name_ar : d.name_en) || ''
  const photo = hasPhoto ? '<img src="/api/employees/' + fileNo + '/documents/photo" style="width:26mm;height:26mm;object-fit:cover;border-radius:50%;border:1mm solid #C9A227;flex-shrink:0">' : ''
  const g1 = grp(ar ? 'العمل والراتب' : 'Job & salary', [[ar ? 'رقم الملف' : 'File no.', d.file_no], [ar ? 'الاسم' : 'Name', nm], [t('f.job_title'), (ar && d.job_title_ar ? d.job_title_ar : d.job_title) || ''], [(ar ? 'مكان العمل' : 'Work place'), (ar ? d.work_place_ar || d.work_place_en : d.work_place_en) || ''], [t('f.join_date'), val('join_date')], [t('f.basic_salary'), val('basic_salary')], [t('f.total_salary'), val('total_salary')]].map(r => row(r[0], r[1])).join(''))
  const g2 = grp(ar ? 'البيانات الشخصية' : 'Personal', [[t('f.nationality'), d.nationality || ''], [t('f.gender'), val('gender')], [t('f.date_of_birth'), val('date_of_birth')], [ar ? 'الحالة' : 'Status', val('status')]].map(r => row(r[0], r[1])).join(''))
  const g3 = grp(ar ? 'الأوراق والإقامة' : 'IDs & residence', grpIds.map(k => row(t('f.' + k), val(k))).join(''))
  const g4 = grp(t('emp.bankTitle'), [[t('bank.iban'), d.bank?.iban || '—'], [t('bank.swift'), d.bank?.swift || '—'], [t('bank.payroll_card'), d.bank?.payroll_card || '—']].map(r => row(r[0], r[1])).join(''))
  const lv = (d.leaves || []).length ? grp(t('emp.leaveTitle'), (d.leaves || []).map((l: any) => row(l.ltype, String(l.start_date).slice(0, 10) + ' - ' + String(l.end_date).slice(0, 10))).join('')) : ''
  const lt = (d.letters || []).length ? grp(t('emp.lettersTitle'), (d.letters || []).map((l: any) => row((ar ? typeLabel(l.type, 'ar') : l.type) + ' ' + (l.ref_no || '—'), (() => { const s2 = String(l.issued_at || '').slice(0, 10); return s2 ? s2.slice(8, 10) + '/' + s2.slice(5, 7) + '/' + s2.slice(0, 4) : '—' })())).join('')) : ''
  return '<!doctype html><html dir="' + (ar ? 'rtl' : 'ltr') + '"><head><meta charset="utf-8"><style>@page{size:A4;margin:4mm 0}.pt{width:210mm;border-collapse:collapse}.pt img{width:210mm;display:block}.pt>tbody>tr>td{padding:2mm 14mm}body{margin:0;width:210mm;position:relative;font-family:"Noto Sans Arabic",Tahoma,sans-serif;color:#1F2430}h1{font-size:16px;margin:0 0 1mm}table{page-break-inside:auto}tr{page-break-inside:avoid}</style></head><body>'
    + '<table class="pt"><thead><tr><td><img src="/api/letterhead/top"></td></tr></thead><tfoot><tr><td><img src="/api/letterhead/foot"></td></tr></tfoot><tbody><tr><td>'
    + '<div style="display:flex;justify-content:space-between;align-items:flex-start;margin-bottom:3mm"><div><h1>' + (ar ? 'كشف ملف موظف' : 'Employee file sheet') + '</h1><div style="color:#7A7566;font-size:11px">' + (ar ? 'تاريخ الطباعة' : 'Printed') + ': ' + new Date().toLocaleDateString('en-GB') + '</div></div>' + photo + '</div>'
    + g1 + g2 + g3 + g4 + lv + lt
    + '</td></tr></tbody></table></body></html>'
}
