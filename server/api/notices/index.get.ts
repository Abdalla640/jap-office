// Office notices: a permanent archive (never deleted). unread = rows with read_at NULL.
export default defineEventHandler(async (event) => {
  await requireUser(event, 'office')
  const q = getQuery(event)
  const limit = Math.min(Math.max(1, Math.floor(+(q.limit || 30)) || 30), 500)
  const [rows] = await db().query('SELECT id,kind,title_ar,title_en,body_ar,body_en,link,file_no,read_at,created_at FROM office_notices ORDER BY id DESC LIMIT ?', [limit]) as any
  const [[c]] = await db().query('SELECT COUNT(*) n FROM office_notices WHERE read_at IS NULL') as any
  const [[t]] = await db().query('SELECT COUNT(*) n FROM office_notices') as any
  return { rows, unread: c.n, total: t.n }
})
