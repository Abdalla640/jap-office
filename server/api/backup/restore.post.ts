import fs from 'node:fs'
import path from 'node:path'
// Restore (user decision: both manager and office). Replaces the data tables with the uploaded backup in ONE transaction. A safety copy of the current data is written to ./backups first. Audit entry in the same transaction.
export default defineEventHandler(async (event) => {
  const u = await requireUser(event)
  const body = await readBody(event)
  const d = body?.backup
  if (!d || d.format !== 'jap-backup' || d.version !== 1 || typeof d.tables !== 'object') throw createError({ statusCode: 422, statusMessage: 'invalid_backup' })
  const conn = await db().getConnection()
  try {
    const cur = await dumpAll(conn)
    fs.mkdirSync(path.resolve('backups'), { recursive: true, mode: 0o700 })
    const f = path.resolve('backups', `pre-restore-${Date.now()}.json`)
    fs.writeFileSync(f, JSON.stringify(cur), { mode: 0o600 })
    // validate columns against the live schema before touching anything
    const plan: { t: string, cols: string[], rows: any[] }[] = []
    for (const t of BACKUP_TABLES) {
      const rows = d.tables[t]
      if (!Array.isArray(rows)) throw createError({ statusCode: 422, statusMessage: 'invalid_backup' })
      const [cols] = await conn.query('SELECT column_name n FROM information_schema.columns WHERE table_schema=DATABASE() AND table_name=?', [t]) as any
      const ok = new Set(cols.map((c: any) => String(c.n || c.N)))
      for (const r of rows) for (const k of Object.keys(r)) if (!ok.has(k)) throw createError({ statusCode: 422, statusMessage: 'invalid_backup' })
      plan.push({ t, cols: rows.length ? Object.keys(rows[0]) : [], rows })
    }
    await conn.beginTransaction()
    for (const p of plan) {
      await conn.query(`DELETE FROM \`${p.t}\``)
      for (const r of p.rows) {
        const cols = Object.keys(r)
        await conn.query(`INSERT INTO \`${p.t}\` (${cols.map(c => '`' + c + '`').join(',')}) VALUES (${cols.map(() => '?').join(',')})`, cols.map(c => (r[c] !== null && typeof r[c] === 'object') ? JSON.stringify(r[c]) : r[c]))
      }
    }
    await conn.query('DELETE FROM undo_log')
    await audit(conn, u.id, 'restore', 'backup', null, plan.map(p => `${p.t}:${p.rows.length}`).join(' '))
    await conn.commit()
    return { ok: true, counts: Object.fromEntries(plan.map(p => [p.t, p.rows.length])) }
  } catch (e) { try { await conn.rollback() } catch {} throw e } finally { conn.release() }
})
