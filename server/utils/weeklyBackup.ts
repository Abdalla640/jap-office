// Monthly backup email: dump all tables, send the JSON to the office mailbox, log the attempt. 10th of each month 13:00 Asia/Dubai.
export async function runBackupEmail(userId: number | null): Promise<{ status: string, error?: string }> {
  const env = process.env
  const to = env.BACKUP_EMAIL_TO || 'office@japalace.com'
  const d = await dumpAll(db())
  const stamp = new Date().toLocaleString('sv', { timeZone: 'Asia/Dubai' })
  const subject = `JAP monthly backup ${stamp.slice(0, 10)}`
  const text = `Automatic monthly backup of the office system (${stamp} Dubai time).\nTables: ${Object.entries(d.tables).map(([k, v]) => `${k}: ${v.length}`).join(', ')}\nKeep this file safe. It holds no logins or passwords.`
  // His 10:14 standing rule: do NOT email the office — file the email into HR documents instead.
  await fileOfficeEmail(db(), { to, subject, text, kind: 'backup', attachments: [{ filename: `jap-backup-${stamp.slice(0, 10)}.json`, content: JSON.stringify(d) }] })
  const r = { ok: false as boolean, error: 'filed_to_hr_documents' }
  const conn = await db().getConnection()
  try {
    await conn.beginTransaction()
    await conn.execute('INSERT INTO backup_emails (to_email,subject,status,error) VALUES (?,?,?,?)', [to, subject, 'filed', 'saved to HR documents'])
    await audit(conn, userId, 'backup_email', 'backup', null, `filed to HR documents (sending disabled) for ${to}`)
    await conn.commit()
  } catch (err) { try { await conn.rollback() } catch {} throw err } finally { conn.release() }
  return { status: 'filed', error: 'saved to HR documents (sending disabled)' }
}
// Next 10th-of-month 13:00 Dubai time. Dubai is fixed UTC+4 (no DST), so 13:00 Dubai = 09:00 UTC; build the instant in UTC so it is correct in any server timezone.
export function nextMonthlyDue(now = new Date()): Date {
  const fmt = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Dubai', year: 'numeric', month: '2-digit' })
  const parts = fmt.formatToParts(now)
  const g = (t: string) => parts.find(p => p.type === t)?.value || ''
  const y = +g('year'), m = +g('month')
  let due = new Date(Date.UTC(y, m - 1, 10, 9, 0, 0))
  if (now >= due) due = new Date(Date.UTC(m === 12 ? y + 1 : y, m === 12 ? 0 : m, 10, 9, 0, 0))
  return due
}
