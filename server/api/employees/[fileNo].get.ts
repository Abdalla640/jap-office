import { recsFor } from '../../utils/leave'
export default defineEventHandler(async (event) => {
  const user = await requireUser(event)
  const [rows] = await db().execute('SELECT * FROM employees WHERE file_no=?', [getRouterParam(event, 'fileNo') ?? '']) as any
  if (!rows[0]) throw createError({ statusCode: 404 })
  const [docs] = await db().query('SELECT kind, MAX(mime) mime, MAX(created_at) created_at, MAX(page_no) pages FROM employee_documents WHERE file_no=? AND deleted_at IS NULL GROUP BY kind', [getRouterParam(event, 'fileNo') ?? '']) as any
  const [bank] = await db().query('SELECT iban, swift, payroll_card, source_month, updated_at FROM employee_bank WHERE file_no=?', [getRouterParam(event, 'fileNo') ?? '']) as any
  const [ins] = await db().query('SELECT name, relation, category, dob, nationality, passport, eid FROM insurance_members WHERE file_no=? LIMIT 1', [getRouterParam(event, 'fileNo') ?? '']) as any
  const leaves = await recsFor(db(), getRouterParam(event, 'fileNo') ?? '')
  const fn0 = getRouterParam(event, 'fileNo') ?? ''
  const [lts] = await db().query('SELECT id, ref_no, type, lang, status, issued_at FROM letters WHERE employee_file_no=? ORDER BY issued_at DESC LIMIT 200', [fn0]) as any
  const [pay] = await db().query('SELECT DISTINCT s.month, r.amount, r.remark, s.channel FROM payroll_rows r JOIN payroll_sources s ON s.source_key=r.source_key WHERE r.employee_id=? ORDER BY s.month DESC LIMIT 60', [fn0]) as any
  const [eml] = await db().query('SELECT at, to_addr, subject, status FROM employee_emails WHERE file_no=? ORDER BY at DESC LIMIT 100', [fn0]) as any
  const [sal] = await db().query('SELECT prev_basic_salary, prev_total_salary, basic_salary, total_salary, effective_from, reason, approved_by, created_at FROM salary_history WHERE file_no=? ORDER BY effective_from DESC, id DESC LIMIT 100', [fn0]) as any
  const [medicalMail] = user.role === 'office' ? await db().execute("SELECT id,DATE_FORMAT(received_utc + INTERVAL 4 HOUR,'%Y-%m-%d %H:%i') received_dubai FROM employee_mail_intake WHERE file_no=? AND category='medical' AND status='filed' ORDER BY received_utc DESC,id DESC", [fn0]) : [[]]
  return { ...rows[0], medical_mail: medicalMail, documents: docs, bank: bank[0] || null, insurance: ins[0] || null, leaves, letters: lts, payroll: pay, emails: eml, salary_history: sal }
})
