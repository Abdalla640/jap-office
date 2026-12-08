// CSV import of employees (same mapping as scripts/seed.mjs). Gender is never set. New file numbers only: existing employees are never overwritten.
export function parseCsv(t: string): string[][]{const out: string[][]=[];let row: string[]=[],f='',q=false;for(let i=0;i<t.length;i++){const ch=t[i];if(q){if(ch=='"'){if(t[i+1]=='"'){f+='"';i++}else q=false}else f+=ch}else if(ch=='"')q=true;else if(ch==','){row.push(f);f=''}else if(ch=='\n'){row.push(f.replace(/\r$/,''));out.push(row);row=[];f=''}else f+=ch}if(f||row.length){row.push(f);out.push(row)}return out}
const dt = (s?: string) => (s && /^\d{4}-\d{2}-\d{2}/.test(s) ? s.slice(0, 10) : null)
export type ImpRow = { file_no: string, name_en: string, name_ar: string | null, nationality: string | null, job_title: string | null, job_title_ar: string | null, passport_no: string | null, passport_expiry: string | null, emirates_id_expiry: string | null, visa_expiry: string | null, date_of_birth: string | null, join_date: string | null, basic_salary: string | null, total_salary: string | null, status: 'active' | 'ended', cancelled_on: string | null, is_test: number }
export function parseEmployees(text: string): { rows: ImpRow[], bad: number, noName: number, dup: number } {
  const all = parseCsv(text.replace(/^\uFEFF/, '')); const h = all.shift() || []
  const rows: ImpRow[] = []; let bad = 0, noName = 0, dup = 0; const seen = new Set<string>()
  for (const r of all) {
    const o: Record<string, string> = Object.fromEntries(h.map((k, j) => [k.trim(), r[j] ?? '']))
    if (!o.ID) continue
    const id = parseInt(o.ID); if (!Number.isFinite(id)) { bad++; continue }
    const fn = String(id); if (seen.has(fn)) { dup++; continue }
    if (!String(o.Name || '').trim()) { noName++; continue }
    seen.add(fn)
    rows.push({ file_no: fn, name_en: String(o.Name).trim(), name_ar: o.NameAr || null, nationality: o.Nationality || null, job_title: o.Job || null, job_title_ar: String(o.JobAr || '').replace(/\[.*?\]/g, '').trim() || null, passport_no: o.PassportNo || null, passport_expiry: dt(o.PassportExpiry), emirates_id_expiry: dt(o.EmiratesIdExpiry), visa_expiry: dt(o.ResidenceExpiry), date_of_birth: dt(o.BirthDate), join_date: dt(o.HireDate), basic_salary: o.BasicSalary || null, total_salary: o.Salary || null, status: o.CancelledOn ? 'ended' : 'active', cancelled_on: dt(o.CancelledOn), is_test: /\b(test|void(ed)?)\b/i.test(o.Name || '') ? 1 : 0 })
  }
  return { rows, bad, noName, dup }
}
