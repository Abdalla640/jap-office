// Per-user table layout prefs (show/hide, order, widths) - user-editable tables feature, Dec 9.
export default defineEventHandler(async (event) => {
  const u = await requireUser(event)
  const [rows] = await db().query('SELECT table_key, prefs FROM user_table_prefs WHERE user_id=?', [u.id]) as any
  const out: Record<string, any> = {}
  for (const r of rows as any[]) { try { out[r.table_key] = JSON.parse(r.prefs) } catch {} }
  return out
})
