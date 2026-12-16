import mysql from 'mysql2/promise'
import { noticeForAudit } from '../../shared/notices'
let pool: mysql.Pool | null = null
export function db() {
  if (!pool) {
    const c = useRuntimeConfig().db
    pool = mysql.createPool({ host: c.host, port: Number(c.port), user: c.user, password: c.password, database: c.database, dateStrings: true, timezone: '+04:00', waitForConnections: true, connectionLimit: 10 })
    // The mysql2 `timezone` option only affects client-side parsing; CURRENT_TIMESTAMP defaults follow the
    // server session time_zone. Set it per connection so every insert stores Dubai wall-clock (host applied
    // the same patch live on Dec 9 after the UTC-storage bug was found).
    pool.on('connection', (conn) => { conn.query("SET time_zone = '+04:00'") })
  }
  return pool
}
export async function audit(conn: mysql.Pool | mysql.PoolConnection, userId: number | null, action: string, entity: string, entityId: string | null, detail?: string) {
  await conn.execute('INSERT INTO audit_log (user_id, action, entity, entity_id, detail) VALUES (?,?,?,?,?)', [userId, action, entity, entityId, detail ?? null])
  // Every addition/edit notifies the office (incl. manager approval), in the
  // same transaction as the change and its audit row — never a silent zero.
  const n = noticeForAudit(action, entity, entityId, detail)
  if (n) await conn.execute(
    'INSERT INTO office_notices (kind,title_ar,title_en,body_ar,body_en,link,file_no) VALUES (?,?,?,?,?,?,?)',
    [n.kind, n.title_ar, n.title_en, n.body_ar, n.body_en, n.link, n.file_no])
}
