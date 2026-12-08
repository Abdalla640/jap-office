// Health box (control panel): is the database reachable, are all tables present, key counts, last backup download. Open to office and manager.
const NEED = ['users', 'sessions', 'employees', 'letters', 'letter_counters', 'audit_log', 'type_styles', 'letter_templates', 'saved_addressees', 'undo_log']
export default defineEventHandler(async (event) => {
  await requireUser(event)
  const q = async (s: string) => ((await db().query(s)) as any)[0]
  const t0 = Date.now(); await q('SELECT 1'); const ms = Date.now() - t0
  const have = new Set((await q('SELECT table_name n FROM information_schema.tables WHERE table_schema=DATABASE()')).map((r: any) => String(r.n || r.N).toLowerCase()))
  const missing = NEED.filter(t => !have.has(t))
  const [[e]] = [await q("SELECT COUNT(*) total, SUM(status='active') active FROM employees")]
  const [[l]] = [await q("SELECT COUNT(*) total, SUM(status='issued') issued, SUM(status='draft') draft FROM letters")]
  const [bk] = await q("SELECT MAX(at) at FROM audit_log WHERE action='backup_download'")
  return { db: 'ok', ms, missing, employees: { total: Number(e.total), active: Number(e.active || 0) }, letters: { total: Number(l.total), issued: Number(l.issued || 0), draft: Number(l.draft || 0) }, last_backup: bk?.at || null, node: process.version }
})
