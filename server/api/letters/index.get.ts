import { REQ_TYPES } from '../../../shared/letters'
const FORMS = REQ_TYPES.map(f => `'${f}'`).join(',')
export default defineEventHandler(async (event) => {
  await requireUser(event)
  const q = getQuery(event)
  const where: string[] = []; const args: any[] = []
  if (q.approval) { where.push('approval=?'); args.push(String(q.approval)) }
  if (q.status) { where.push('status=?'); args.push(String(q.status)) }
  if (q.scope === 'company') where.push(`type IN ('entry_semi','entry_daily')`)
  else if (q.scope === 'forms') where.push(`type IN (${FORMS}) AND type NOT IN ('entry_semi','entry_daily')`)
  else if (q.scope === 'letters') where.push(`type NOT IN (${FORMS}) AND type NOT IN ('entry_semi','entry_daily')`)
  if (q.type) { where.push('type=?'); args.push(String(q.type)) }
  if (q.q) { where.push('(ref_no LIKE ? OR employee_file_no LIKE ? OR employee_name LIKE ?)'); const l = `%${q.q}%`; args.push(l, l, l) }
  const w = where.length ? 'WHERE ' + where.join(' AND ') : ''
  const page = Math.max(1, Number(q.page) || 1), size = Math.min(10000, Math.max(1, Number(q.size) || 25))
  const [[t]] = await db().query(`SELECT COUNT(*) c FROM letters ${w}`, args) as any
  const [rows] = await db().query(`SELECT id,ref_no,type,lang,employee_file_no,employee_name,status,approval,created_at,issued_at FROM letters ${w} ORDER BY id DESC LIMIT ? OFFSET ?`, [...args, size, (page - 1) * size]) as any
  const scopeW = q.scope === 'company' ? `WHERE type IN ('entry_semi','entry_daily')` : q.scope === 'forms' ? `WHERE type IN (${FORMS}) AND type NOT IN ('entry_semi','entry_daily')` : q.scope === 'letters' ? `WHERE type NOT IN (${FORMS}) AND type NOT IN ('entry_semi','entry_daily')` : ''
  const [[c]] = await db().query(`SELECT COUNT(*) total, SUM(status='issued') issued, SUM(status='draft') draft, SUM(status='voided') voided FROM letters ${scopeW}`) as any
  const counts = { total: Number(c.total || 0), issued: Number(c.issued || 0), draft: Number(c.draft || 0), voided: Number(c.voided || 0) }
  return { total: t.c, page, rows, counts }
})
