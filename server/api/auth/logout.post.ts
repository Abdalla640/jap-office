export default defineEventHandler(async (event) => {
  const sid = getCookie(event, 'jap_sid')
  if (sid) await db().execute('DELETE FROM sessions WHERE id=?', [sid])
  deleteCookie(event, 'jap_sid', { path: '/' })
  return { ok: true }
})
