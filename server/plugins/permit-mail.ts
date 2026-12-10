// Every 15 minutes: read the office mailbox (read-only) for approved entry permits. Production only, and only when the mailbox is connected.
export default defineNitroPlugin(() => {
  if (process.env.JAP_DEV) return
  let busy = false
  const tick = async () => {
    if (busy || !mailConfigured()) return
    busy = true
    try { await pollPermitMail() } catch (e) { console.error('permit mail poll failed:', (e as Error).message) } finally { busy = false }
  }
  setInterval(tick, 15 * 60 * 1000)
  setTimeout(tick, 60 * 1000)
})
