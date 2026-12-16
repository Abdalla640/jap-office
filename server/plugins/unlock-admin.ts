// One-time unlock (2026-12-16): Abdullah locked out of Admin after failed
// attempts. Clear login_attempts for Admin only, password unchanged.
// Guarded by migrate_marks marker, runs exactly once.
export default defineNitroPlugin(() => {
  if (process.env.JAP_DEV) return
  setTimeout(async () => {
    try {
      const conn = await db().getConnection()
      try {
        await conn.query('CREATE TABLE IF NOT EXISTS migrate_marks (name VARCHAR(80) PRIMARY KEY, at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP)')
        const [m] = await conn.query("SELECT 1 FROM migrate_marks WHERE name='unlock_admin_20261216_1915'") as any
        if (m.length) return
        await conn.beginTransaction()
        await conn.execute("DELETE FROM login_attempts WHERE username='Admin'")
        try { await conn.execute("UPDATE users SET failed_logins=0, locked_until=NULL WHERE username='Admin'") } catch {}
        await conn.execute("INSERT INTO migrate_marks (name) VALUES ('unlock_admin_20261216_1915')")
        await audit(conn, null, 'login_unlock', 'user', 'Admin', 'one-time lockout clear, password unchanged')
        await conn.commit()
      } catch { try { await conn.rollback() } catch {} } finally { conn.release() }
    } catch {}
  }, 15 * 1000)
})
