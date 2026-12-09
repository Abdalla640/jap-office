// Hourly check: when the monthly backup email is due (10th of the month 13:00 Dubai) and not yet sent, send it.
export default defineNitroPlugin(() => {
  if (process.env.JAP_DEV) return // dev/test only - the automatic sender runs in production
  const tick = async () => {
    try {
      const [rows] = await db().query("SELECT sent_at FROM backup_emails WHERE status IN ('sent','filed') ORDER BY id DESC LIMIT 1") as any
      const due = nextMonthlyDue()
      const prev = new Date(due); prev.setMonth(prev.getMonth() - 1)
      const dueNow = due <= new Date() ? due : prev
      if (!rows[0] || new Date(rows[0].sent_at) < dueNow) await runBackupEmail(null)
    } catch {}
  }
  setInterval(tick, 60 * 60 * 1000)
  setTimeout(tick, 30 * 1000)
})
