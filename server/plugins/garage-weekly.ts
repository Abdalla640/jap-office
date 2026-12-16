// Weekly Darb automation guard (Abdullah 2026-12-16): once a week the garage
// must be refreshed from Darb (sign-in + OTP from the office mailbox, then the
// full copy lands via POST /api/garage/import, which audits + notifies the
// office). The Darb sign-in itself runs in the office browser automation —
// credentials/OTP never live in this server. This plugin only watches the
// clock: when the sync is due and no notice went out today, it notifies the
// office bell so the weekly run happens and nothing silently goes stale.
import { syncDue } from '../../shared/garage'
export default defineNitroPlugin(() => {
  if (process.env.JAP_DEV) return
  const tick = async () => {
    try {
      await ensureGarageTables()
      const state = await garageState()
      if (!syncDue(state.last_sync_at)) return
      const today = new Date().toLocaleDateString('sv-SE', { timeZone: 'Asia/Dubai' })
      if (state.sync_notice_date === today) return
      const conn = await db().getConnection()
      try {
        await conn.beginTransaction()
        await setGarageState(conn, 'sync_notice_date', today)
        await audit(conn, null, 'garage_sync_due', 'garage', null,
          state.last_sync_at ? `last sync ${state.last_sync_at}` : 'never synced')
        await conn.commit()
      } catch { await conn.rollback() } finally { conn.release() }
    } catch {}
  }
  setInterval(tick, 60 * 60 * 1000)
  setTimeout(tick, 45 * 1000)
})
