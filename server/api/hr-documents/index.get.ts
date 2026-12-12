// HR documents: office-bound emails filed here instead of being sent (his 10:14 standing rule).
export default defineEventHandler(async (event) => {
  await requireUser(event, 'office')
  setHeader(event, 'cache-control', 'private, no-store')
  setHeader(event, 'x-content-type-options', 'nosniff')
  const [rows] = await db().query('SELECT id,kind,to_email,subject,LEFT(body,400) preview,attachment_name,created_at FROM hr_documents ORDER BY id DESC LIMIT 100') as any
  return { rows }
})
