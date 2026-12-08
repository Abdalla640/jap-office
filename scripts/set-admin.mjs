// One-off: create/replace the office + manager logins with strong passwords from env. Run: node scripts/set-admin.mjs
// Env: DB_HOST DB_PORT DB_USER DB_PASSWORD DB_NAME (or NUXT_DB_*), OFFICE_USER OFFICE_PASS MANAGER_USER MANAGER_PASS
import mysql from 'mysql2/promise'
import bcrypt from 'bcryptjs'
const c = await mysql.createConnection({ host: process.env.DB_HOST || process.env.NUXT_DB_HOST || '127.0.0.1', port: +(process.env.DB_PORT || process.env.NUXT_DB_PORT || 3306), user: process.env.DB_USER || process.env.NUXT_DB_USER || 'jap', password: process.env.DB_PASSWORD || process.env.NUXT_DB_PASSWORD || '', database: process.env.DB_NAME || process.env.NUXT_DB_DATABASE || 'jap' })
const need = ['OFFICE_USER', 'OFFICE_PASS', 'MANAGER_USER', 'MANAGER_PASS']
for (const k of need) if (!process.env[k] || String(process.env[k]).length < 8) { console.error('missing/short env ' + k + ' (min 8 chars)'); process.exit(1) }
const put = async (u, p) => { const h = await bcrypt.hash(p, 10); await c.execute('INSERT INTO users (username,password_hash,role,active) VALUES (?,?,?,1) ON DUPLICATE KEY UPDATE password_hash=VALUES(password_hash), role=VALUES(role), active=1, failed_logins=0, locked_until=NULL', [u, h, u === process.env.OFFICE_USER ? 'office' : 'manager']) }
await put(process.env.OFFICE_USER, process.env.OFFICE_PASS); await put(process.env.MANAGER_USER, process.env.MANAGER_PASS)
await c.execute("UPDATE users SET active=0 WHERE username='Admin'")
console.log('logins set; dev Admin disabled')
await c.end()
