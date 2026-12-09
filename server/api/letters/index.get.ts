import { REQ_TYPES } from '../../../shared/letters'
const FORMS = REQ_TYPES.map(f => `'${f}'`).join(',')
export default defineEventHandler(async (event) => {
  await requireUser(event)
  const q = getQuery(event)
  const where: string[] = []; const args: any[] = []
  if (q.approval) { where.push('approval=?'); args.push(String(q.approval)) }
  if (q.status) { where.push('status=?'); args.push(String(q.status)) }
  if (q.scope === 'forms') where.push(`type IN (${FORMS})`)
  else if (q.scope === 'letters') where.push(`type NOT IN (${FORMS})`)
  if (q.type) { where.push('type=?'); args.push(String(q.type)) }
  if (q.q) { where.push('(ref_no LIKE ? OR employee_file_no LIKE ? OR employee_name LIKE ?)'); const l = `%${q.q}%`; args.push(l, l, l) }
  const w = where.length ? 'WHERE ' + where.join(' AND ') : ''
  const page = Math.max(1, Number(q.page) || 1), size = Math.min(10000, Math.max(1, Number(q.size) || 25))
  const [[t]] = await db().query(`SELECT COUNT(*) c FROM letters ${w}`, args) as any
  const [rows] = await db().query(`SELECT id,ref_no,type,lang,employee_file_no,employee_name,status,approval,created_at,issued_at FROM letters ${w} ORDER BY id DESC LIMIT ? OFFSET ?`, [...args, size, (page - 1) * size]) as any
  return { total: t.c, page, rows }
})
