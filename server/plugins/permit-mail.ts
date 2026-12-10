// Read the office inbox only while the exact Gmail read-only connection is configured.
export default defineNitroPlugin(() => {
  if (process.env.JAP_DEV || !mailConfigured()) return
  let busy = false
  const tick = async () => {
    if (busy) return
    busy = true
    try { await pollPermitMail() } catch { console.error('Office email intake did not finish; check the read-only Gmail configuration and service status.') } finally { busy = false }
  }
  setInterval(tick, 15 * 60 * 1000)
  setTimeout(tick, 60 * 1000)
})
