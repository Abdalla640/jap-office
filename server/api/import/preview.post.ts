import { parseEmployees } from '../../../shared/importCsv'
// Preview only: nothing is written. Counts and the first rows.
export default defineEventHandler(async (event) => {
  await requireUser(event)
  const b = await readBody(event); if (typeof b?.csv !== 'string' || b.csv.length > 5_000_000) throw createError({ statusCode: 422, statusMessage: 'invalid' })
  const p = parseEmployees(b.csv)
  if (!p.rows.length) throw createError({ statusCode: 422, statusMessage: 'no_rows' })
  const [ex] = await db().query('SELECT file_no FROM employees') as any
  const have = new Set(ex.map((r: any) => String(r.file_no)))
  const fresh = p.rows.filter(r => !have.has(r.file_no))
  const cnt = (k: keyof (typeof p.rows)[0]) => fresh.filter(r => r[k]).length
  return { total: p.rows.length, new: fresh.length, existing: p.rows.length - fresh.length, bad_id: p.bad, no_name: p.noName, duplicate: p.dup,
    fields: { name_ar: cnt('name_ar'), job_title_ar: cnt('job_title_ar'), passport_expiry: cnt('passport_expiry'), emirates_id_expiry: cnt('emirates_id_expiry'), visa_expiry: cnt('visa_expiry'), date_of_birth: cnt('date_of_birth'), join_date: cnt('join_date'), total_salary: cnt('total_salary') },
    sample: fresh.slice(0, 8).map(r => ({ file_no: r.file_no, name_en: r.name_en, job_title: r.job_title, nationality: r.nationality })) }
})
