// One-time restore (2026-12-16): during the manager-approval demo the two
// free-form employment certificate types were temporarily set to 10.5px.
// Demo done, test requests deleted — return both to the approved 14.5px
// default (no type_styles row = 14.5, approved family). Guarded by a
// migrate_marks marker and by font_size=10.5, so it runs exactly once and
// never overrides a later deliberate choice. Same step in scripts/migrate.mjs.
export default defineNitroPlugin(() => {
  if (process.env.JAP_DEV) return
  setTimeout(async () => {
    try {
      const conn = await db().getConnection()
      try {
        await conn.query('CREATE TABLE IF NOT EXISTS migrate_marks (name VARCHAR(80) PRIMARY KEY, at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP)')
        const [m] = await conn.query("SELECT 1 FROM migrate_marks WHERE name='font_restore_employment_free_20261216'") as any
        if (m.length) return
        await conn.beginTransaction()
        const [res] = await conn.execute(
          "DELETE FROM type_styles WHERE type IN ('employment_free_ar','employment_free_en') AND font_size=10.5") as any
        await conn.execute("INSERT INTO migrate_marks (name) VALUES ('font_restore_employment_free_20261216')")
        if (res.affectedRows) await audit(conn, null, 'font_reset', 'type_style', 'employment_free_ar,en', 'demo 10.5 back to approved 14.5')
        await conn.commit()
      } catch { try { await conn.rollback() } catch {} } finally { conn.release() }
    } catch {}
  }, 20 * 1000)
})
