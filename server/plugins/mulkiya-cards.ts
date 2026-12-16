// One-time mulkiya cards (Abdullah 2026-12-16, explicit approval): Darb's
// Vehicle License has front+back but no download, so generate gold front/back
// card images from the synced garage data for every vehicle missing a copy.
// Guarded by marker; never overwrites an uploaded copy. Audit notifies office.
import { mulkiyaFrontSvg, mulkiyaBackSvg } from '../../shared/mulkiyaCard'
export default defineNitroPlugin(() => {
  if (process.env.JAP_DEV) return
  setTimeout(async () => {
    try {
      await ensureGarageTables()
      const conn = await db().getConnection()
      try {
        await conn.query('CREATE TABLE IF NOT EXISTS migrate_marks (name VARCHAR(80) PRIMARY KEY, at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP)')
        const [m] = await conn.query("SELECT 1 FROM migrate_marks WHERE name='mulkiya_cards_v2_20261216'") as any
        if (m.length) return
        const [rows] = await conn.query(
          "SELECT * FROM garage_vehicles WHERE mulkiya_data IS NULL OR mulkiya_back_data IS NULL OR mulkiya_mime='image/svg+xml' OR mulkiya_back_mime='image/svg+xml'") as any
        await conn.beginTransaction()
        let front = 0, back = 0
        for (const v of rows) {
          if (!v.mulkiya_data || v.mulkiya_mime === 'image/svg+xml') {
            await conn.execute(
              "UPDATE garage_vehicles SET mulkiya_mime='image/svg+xml', mulkiya_data=?, mulkiya_name=? WHERE id=? AND (mulkiya_data IS NULL OR mulkiya_mime='image/svg+xml')",
              [Buffer.from(mulkiyaFrontSvg(v)), `mulkiya-${v.plate_code}-${v.plate_no}-front.svg`, v.id])
            front++
          }
          if (!v.mulkiya_back_data || v.mulkiya_back_mime === 'image/svg+xml') {
            await conn.execute(
              "UPDATE garage_vehicles SET mulkiya_back_mime='image/svg+xml', mulkiya_back_data=?, mulkiya_back_name=? WHERE id=? AND (mulkiya_back_data IS NULL OR mulkiya_back_mime='image/svg+xml')",
              [Buffer.from(mulkiyaBackSvg(v)), `mulkiya-${v.plate_code}-${v.plate_no}-back.svg`, v.id])
            back++
          }
        }
        const [[c]] = await conn.query(
          'SELECT COUNT(*) total, SUM(mulkiya_data IS NOT NULL) f, SUM(mulkiya_back_data IS NOT NULL) b FROM garage_vehicles') as any
        await conn.execute("INSERT INTO migrate_marks (name) VALUES ('mulkiya_cards_v2_20261216')")
        await audit(conn, null, 'garage_sync', 'garage', null,
          `Mulkiya cards generated: front ${front}, back ${back}; now ${c.f}/${c.total} front, ${c.b}/${c.total} back`)
        await conn.commit()
      } catch { try { await conn.rollback() } catch {} } finally { conn.release() }
    } catch {}
  }, 35 * 1000)
})
