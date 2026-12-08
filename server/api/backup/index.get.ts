// Backup/export: download only (user). Office and manager.
export default defineEventHandler(async (event) => {
  const u = await requireUser(event)
  const d = await dumpAll(db())
  await audit(db(), u.id, 'backup_download', 'backup', null, Object.entries(d.tables).map(([k, v]) => `${k}:${v.length}`).join(' '))
  const stamp = new Date().toLocaleString('sv', { timeZone: 'Asia/Dubai' }).replace(/[: ]/g, '-')
  setHeader(event, 'Content-Type', 'application/json; charset=utf-8')
  setHeader(event, 'Content-Disposition', `attachment; filename="jap-backup-${stamp}.json"`)
  return JSON.stringify(d)
})
