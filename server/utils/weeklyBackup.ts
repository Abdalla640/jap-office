// Weekly backup email: dump all tables, send the JSON to the office mailbox, log the attempt. Sunday 08:00 Asia/Dubai.
export async function runBackupEmail(userId: number | null): Promise<{ status: string, error?: string }> {
  const env = process.env
  const to = env.BACKUP_EMAIL_TO || 'office@japalace.com'
  const d = await dumpAll(db())
  const stamp = new Date().toLocaleString('sv', { timeZone: 'Asia/Dubai' })
  const subject = `JAP weekly backup ${stamp.slice(0, 10)}`
  const text = `Automatic weekly backup of the office system (${stamp} Dubai time).\nTables: ${Object.entries(d.tables).map(([k, v]) => `${k}: ${v.length}`).join(', ')}\nKeep this file safe. It holds no logins or passwords.`
  const r = await sendMail({ to, subject, text, attachments: [{ filename: `jap-backup-${stamp.slice(0, 10)}.json`, content: JSON.stringify(d) }] })
  const conn = await db().getConnection()
  try {
    await conn.beginTransaction()
    await conn.execute('INSERT INTO backup_emails (to_email,subject,status,error) VALUES (?,?,?,?)', [to, subject, r.ok ? 'sent' : 'failed', r.ok ? '' : (r.error || '')])
    await audit(conn, userId, 'backup_email', 'backup', null, `${r.ok ? 'sent' : 'failed'} to ${to}${r.ok ? '' : ' ' + (r.error || '')}`)
    await conn.commit()
  } catch (err) { try { await conn.rollback() } catch {} throw err } finally { conn.release() }
  return { status: r.ok ? 'sent' : 'failed', error: r.error }
}
// Next Sunday 08:00 Dubai time.
export function nextWeeklyDue(now = new Date()): Date {
  const fmt = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Dubai', year: 'numeric', month: '2-digit', day: '2-digit', weekday: 'short', hour: '2-digit', minute: '2-digit', hour12: false })
  const parts = fmt.formatToParts(now)
  const g = (t: string) => parts.find(p => p.type === t)?.value || ''
  const local = new Date(`${g('year')}-${g('month')}-${g('day')}T${g('hour') === '24' ? '00' : g('hour')}:${g('minute')}:00`)
  const add = ((7 - local.getDay()) % 7) || (local.getHours() >= 8 ? 7 : 0)
  const due = new Date(local); due.setDate(due.getDate() + add); due.setHours(8, 0, 0, 0)
  return due
}
