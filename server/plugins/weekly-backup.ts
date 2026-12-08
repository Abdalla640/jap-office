// Hourly check: when the weekly backup email is due (Sunday 08:00 Dubai) and not yet sent, send it.
export default defineNitroPlugin(() => {
  if (process.env.JAP_DEV) return // dev/test only - the automatic sender runs in production
  const tick = async () => {
    try {
      const [rows] = await db().query('SELECT sent_at FROM backup_emails WHERE status=? ORDER BY id DESC LIMIT 1', ['sent']) as any
      const due = nextWeeklyDue()
      const dueNow = due <= new Date() ? due : new Date(due.getTime() - 7 * 864e5)
      if (!rows[0] || new Date(rows[0].sent_at) < dueNow) await runBackupEmail(null)
    } catch {}
  }
  setInterval(tick, 60 * 60 * 1000)
  setTimeout(tick, 30 * 1000)
})
