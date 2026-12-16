// Poll the office mailbox every 10 minutes — only when the read gate is on
// (JAP_OFFICE_MAIL_ENABLE=1) and a receiving source (intake IMAP preferred,
// else Gmail grant) + private storage are configured.
// Filing additionally needs JAP_OFFICE_MAIL_FILE_ENABLE=1; until then every
// attachment lands in the review queue (observation mode).
export default defineNitroPlugin(() => {
  if (process.env.JAP_DEV || !officeMailPipelineConfigured()) return
  let busy = false
  const tick = async () => {
    if (busy) return
    busy = true
    try { await pollOfficeMailPipeline() }
    catch { console.error('Office-mail pipeline did not finish; check intake IMAP/Gmail grant, cutoff and private storage.') }
    finally { busy = false }
  }
  setInterval(tick, 10 * 60 * 1000)
  setTimeout(tick, 90 * 1000)
})
