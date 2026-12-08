import type mysql from 'mysql2/promise'
// Data tables in a backup. Logins (users, sessions, login attempts) are NOT included so no password hashes leave the system. The audit log is never restored or overwritten.
export const BACKUP_TABLES = ['employees', 'letters', 'letter_counters', 'type_styles', 'letter_templates', 'saved_addressees', 'request_events', 'leave_records', 'letterhead_images']
export async function dumpAll(conn: mysql.Pool | mysql.PoolConnection) {
  const tables: Record<string, any[]> = {}
  for (const t of BACKUP_TABLES) { const [rows] = await conn.query(`SELECT * FROM \`${t}\``) as any; tables[t] = rows }
  return { format: 'jap-backup', version: 1, created_at: new Date().toISOString(), tables }
}
