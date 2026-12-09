// Send the monthly backup email now (office only). Logged whether it sends or the SMTP is not configured.
export default defineEventHandler(async (event) => {
  const u = await requireUser(event, 'office')
  return await runBackupEmail(u.id)
})
