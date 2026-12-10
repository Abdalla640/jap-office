// Insurance section: every employee beside their insurance card and insurance members (employee + dependents), sorted by file number, searchable.
export default defineEventHandler(async (event) => {
  await requireUser(event)
  const q = getQuery(event)
  const s = String(q.q || '').trim()
  const w = ["e.status<>'ended'"]
  const args: any[] = []
  if (s) { w.push('(e.file_no LIKE ? OR e.name_en LIKE ? OR e.name_ar LIKE ?)'); const like = `%${s}%`; args.push(like, like, like) }
  const [rows] = await db().query(`SELECT e.file_no,e.name_en,e.name_ar,e.job_title,e.is_test,d.card_at, d.card_mime
    FROM employees e LEFT JOIN (SELECT file_no, MAX(created_at) card_at, MAX(mime) card_mime FROM employee_documents WHERE kind='insurance' AND deleted_at IS NULL GROUP BY file_no) d ON d.file_no=e.file_no
    WHERE ${w.join(' AND ')} ORDER BY CAST(e.file_no AS UNSIGNED), e.file_no LIMIT 300`, args) as any
  const fileNos = rows.map((r: any) => r.file_no)
  const byFile: Record<string, any[]> = {}
  if (fileNos.length) {
    const [members] = await db().query(`SELECT id,file_no,name,relation,category,gender,dob,nationality,passport,eid,job,band,notes FROM insurance_members WHERE file_no IN (${fileNos.map(() => '?').join(',')}) ORDER BY CAST(file_no AS UNSIGNED), file_no, relation='الموظف' DESC, id`, fileNos) as any
    for (const m of members) (byFile[m.file_no] = byFile[m.file_no] || []).push(m)
  }
  return rows.map((r: any) => ({ ...r, members: byFile[r.file_no] || [] }))
})
