export default defineEventHandler(async (event) => {
  await requireUser(event)
  const [rows] = await db().execute('SELECT e.action,e.reason,e.at,u.username FROM request_events e LEFT JOIN users u ON u.id=e.user_id WHERE e.letter_id=? ORDER BY e.id', [Number(getRouterParam(event, 'id'))]) as any
  return rows
})
