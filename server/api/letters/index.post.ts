import { buildBody, isForm } from '../../../shared/letters'
import { z } from 'zod'
import { buildPaper, isPaper, type PaperType } from '../../../shared/papers'
const Body = z.object({ exception: z.string().max(300).optional(), type: z.enum(['salary_en', 'salary_ar', 'exp', 'manual_en', 'manual_ar', 'salary_free_en', 'salary_free_ar', 'passport', 'renewal', 'return', 'cancel', 'leave', 'employment_en', 'employment_ar', 'eos', 'employment_free_en', 'employment_free_ar', 'entry_semi', 'entry_daily', 'covid', 'visa']).optional(), paper: z.record(z.string(), z.any()).optional(), template_id: z.number().int().optional(), employee: z.string().max(20).optional(), free: z.object({ name: z.string().trim().min(1).max(200), name_ar: z.string().trim().max(200).optional(), nationality: z.string().trim().max(80).optional(), passport: z.string().trim().max(20).optional(), job: z.string().trim().max(120).optional(), job_ar: z.string().trim().max(120).optional(), join_date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(), salary: z.number().min(0).max(10000000).optional() }).optional(), addressee: z.enum(['wm', 'gdrfa', 'bank', 'embassy', 'other']).optional(), addresseeOther: z.string().trim().max(200).optional(), passportNo: z.string().trim().max(20).optional(), gender: z.enum(['m', 'f']).optional(), extra: z.record(z.string(), z.string().trim().max(200)).optional() })
export default defineEventHandler(async (event) => {
  const u = await requireUser(event, 'office')
  const r = Body.safeParse(await readBody(event))
  if (!r.success) throw createError({ statusCode: 422, statusMessage: 'invalid' })
  const b = r.data
  if (!b.type) b.type = (b as any).lang === 'en' ? 'manual_en' : 'manual_ar'
  if (isPaper(b.type)) {
    const x = b.paper || {}
    const rows = (a: any) => Array.isArray(a) ? a.filter((r: any) => r && String(r.n || '').trim()) : []
    const t = b.type as PaperType
    const label = t === 'entry_semi' ? String(x.c || x.cen || '').trim() : t === 'entry_daily' ? String(x.co || '').trim() : t === 'visa' ? String(rows(x.rows)[0]?.n || '').trim() : String(rows(x.rows)[0]?.n || '').trim()
    if (!label || ((t === 'visa' || t === 'covid') && !rows(x.rows).length)) throw createError({ statusCode: 422, statusMessage: 'invalid' })
    const html = buildPaper(t, x)
    const conn = await db().getConnection()
    try {
      await conn.beginTransaction()
      const [res] = await conn.execute('INSERT INTO letters (year,type,lang,employee_file_no,employee_name,addressee,addressee_other,body_html,body_dir,detail,status,created_by) VALUES (?,?,?,?,?,?,?,?,?,?,"draft",?)',
        [Number(dubaiToday().slice(0, 4)), t, 'ar', null, label.slice(0, 200), null, null, html, 'rtl', JSON.stringify({ paper: x }), u.id]) as any
      await audit(conn, u.id, 'letter_draft', 'letter', String(res.insertId), `${t} ${label.slice(0, 60)}`)
      await conn.commit()
      return { id: res.insertId }
    } catch (e) { try { await conn.rollback() } catch {} throw e } finally { conn.release() }
  }
  let emp: any
  if (!b.employee && !isFree(b.type)) {
    if (b.type === 'leave' || b.type === 'eos' || isForm(b.type)) throw createError({ statusCode: 422, statusMessage: 'employee_required' })
    emp = { file_no: null, name_en: '', name_ar: null, nationality: '', passport_no: '', job_title: '', job_title_ar: null, join_date: null, total_salary: null, passport_expiry: null }
  } else if (isFree(b.type)) {
    if (!b.free) throw createError({ statusCode: 422, statusMessage: 'invalid' })
    const f = b.free
    emp = { file_no: null, name_en: f.name, name_ar: f.name_ar || null, nationality: f.nationality || '', passport_no: f.passport || '', job_title: f.job || '', job_title_ar: f.job_ar || null, join_date: f.join_date || null, total_salary: f.salary, passport_expiry: null }
  } else {
    const [rows] = await db().execute('SELECT *, DATE_FORMAT(cancelled_on,"%Y-%m-%d") AS cancelled_on_s FROM employees WHERE file_no=? AND is_test=0', [b.employee || '']) as any
    emp = rows[0]
    if (!emp) throw createError({ statusCode: 404, statusMessage: 'employee_not_found' })
  }
  if (isAddr(b.type) || b.type === 'exp') { if (!b.gender) throw createError({ statusCode: 422, statusMessage: 'gender_required' }) }
  if (isAddr(b.type)) {
    if (!b.addressee) throw createError({ statusCode: 422, statusMessage: 'addressee_required' })
    if (['bank', 'embassy', 'other'].includes(b.addressee) && !b.addresseeOther) throw createError({ statusCode: 422, statusMessage: 'addressee_required' })
    if (passportBlocked(emp, b.type, b.passportNo)) throw createError({ statusCode: 422, statusMessage: 'passport_expired' })
  }
  if (b.type === 'leave') {
    const x: any = b.extra || {}
    if (!x.start || !x.end) throw createError({ statusCode: 422, statusMessage: 'dates_required' })
    if (String(x.end) < String(x.start)) throw createError({ statusCode: 422, statusMessage: 'dates_order' })
    const chk = await leaveCheck(db(), emp.file_no, String(x.ltype || 'annual'), String(x.start), String(x.end))
    if (chk.needs_exception && !String(b.exception || '').trim()) throw createError({ statusCode: 422, statusMessage: 'exception_required' })
  }
  if (b.type === 'eos') {
    const x: any = b.extra || {}
    if (!emp.join_date) throw createError({ statusCode: 422, statusMessage: 'no_join_date' })
    if (!x.end) throw createError({ statusCode: 422, statusMessage: 'dates_required' })
    const basic = Number(x.basic || emp.basic_salary || 0)
    if (!basic) throw createError({ statusCode: 422, statusMessage: 'no_basic' })
    const chk = await leaveCheck(db(), emp.file_no, 'annual', String(x.end), String(x.end))
    b.extra = { ...x, end: String(x.end).slice(0, 10), unpaid: Number(x.unpaid || 0), basic, leave_days: chk.balance }
  }
  let html = buildBody({ type: b.type, emp, addressee: b.addressee || 'wm', addresseeOther: b.addresseeOther, passportNo: b.passportNo?.toUpperCase(), extra: b.extra, gender: b.gender, cancelledOn: emp.cancelled_on_s || null })
  if (b.template_id && (b.type === 'manual_en' || b.type === 'manual_ar')) {
    const [tr] = await db().execute('SELECT body_html FROM letter_templates WHERE id=? AND type=?', [b.template_id, b.type]) as any
    if (!tr[0]) throw createError({ statusCode: 404, statusMessage: 'template_not_found' })
    html = tr[0].body_html
  }
  const lang = LETTER_TYPES.find(t => t.value === b.type)!.lang
  const conn = await db().getConnection()
  try {
    await conn.beginTransaction()
    const [res] = await conn.execute('INSERT INTO letters (year,type,lang,employee_file_no,employee_name,addressee,addressee_other,body_html,body_dir,detail,status,created_by) VALUES (?,?,?,?,?,?,?,?,?,?,"draft",?)',
      [Number(dubaiToday().slice(0, 4)), b.type, lang, emp.file_no, emp.name_en, b.addressee ?? null, b.addresseeOther ?? null, html, ['salary_ar', 'manual_ar', 'employment_ar', 'employment_free_ar'].includes(b.type) ? 'rtl' : 'ltr', JSON.stringify({ leave_exception: b.type === 'leave' ? (String(b.exception || '').trim() || null) : null, passportNo: b.passportNo?.toUpperCase() ?? null, extra: b.extra ?? null, gender: b.gender ?? null }), u.id]) as any
    await audit(conn, u.id, 'letter_draft', 'letter', String(res.insertId), `${b.type} ${emp.file_no}`)
    await conn.commit()
    return { id: res.insertId }
  } catch (e) { try { await conn.rollback() } catch {} throw e } finally { conn.release() }
})
