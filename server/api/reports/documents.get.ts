// E-archive: every stored employee document with its employee, newest first.
// ?archived=1 (office only): the deleted-documents archive — soft-deleted docs with who/when, for review and restore.
export default defineEventHandler(async (event) => {
  const u = await requireUser(event)
  if (String(getQuery(event).archived || '') === '1') {
    if (u.role !== 'office') throw createError({ statusCode: 403 })
    const [rows] = await db().query(`SELECT d.file_no, d.kind, MAX(d.deleted_at) deleted_at, MAX(d.page_no) pages, e.name_en, e.name_ar, usr.username deleted_by_name FROM employee_documents d JOIN employees e ON e.file_no=d.file_no LEFT JOIN users usr ON usr.id=d.deleted_by WHERE d.deleted_at IS NOT NULL GROUP BY d.file_no, d.kind, e.name_en, e.name_ar, usr.username ORDER BY deleted_at DESC LIMIT 300`) as any
    return rows
  }
  // Paged mode (batch: reports pagination/type+date filters/count): true total beyond the old 300 cap, optional kind/date filters.
  const gq = getQuery(event)
  if (gq.paged) {
    const kind = String(gq.kind || '').slice(0, 20), from = String(gq.from || ''), to = String(gq.to || '')
    const page = Math.max(1, Number(gq.page) || 1), size = Math.min(100, Math.max(5, Number(gq.size) || 25))
    const conds = ['d.deleted_at IS NULL']; const params: any[] = []
    if (kind) { conds.push('d.kind=?'); params.push(kind) }
    if (/^\d{4}-\d{2}-\d{2}$/.test(from)) { conds.push('d.created_at >= ?'); params.push(from + ' 00:00:00') }
    if (/^\d{4}-\d{2}-\d{2}$/.test(to)) { conds.push('d.created_at <= ?'); params.push(to + ' 23:59:59') }
    const base = `FROM employee_documents d JOIN employees e ON e.file_no=d.file_no WHERE ${conds.join(' AND ')} GROUP BY d.file_no, d.kind, e.name_en, e.name_ar`
    const [cnt] = await db().query(`SELECT COUNT(*) n FROM (SELECT 1 ${base}) x`, params) as any
    const [krows] = await db().query('SELECT DISTINCT d.kind FROM employee_documents d WHERE d.deleted_at IS NULL ORDER BY d.kind') as any
    const [rows] = await db().query(`SELECT d.file_no, d.kind, MAX(d.created_at) created_at, MAX(d.page_no) pages, e.name_en, e.name_ar ${base} ORDER BY created_at DESC, d.file_no, d.kind LIMIT ? OFFSET ?`, [...params, size, (page - 1) * size]) as any
    return { rows, total: Number((cnt as any[])[0]?.n || 0), kinds: (krows as any[]).map(k => k.kind) }
  }
  const [rows] = await db().query(`SELECT d.file_no, d.kind, MAX(d.created_at) created_at, MAX(d.page_no) pages, e.name_en, e.name_ar FROM employee_documents d JOIN employees e ON e.file_no=d.file_no WHERE d.deleted_at IS NULL GROUP BY d.file_no, d.kind, e.name_en, e.name_ar ORDER BY created_at DESC LIMIT 300`) as any
  return rows
})
