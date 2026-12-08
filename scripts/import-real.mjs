// One-off: import the REAL data dump into the deployed DB. The dump file is private (never in the repo).
// Run: node scripts/import-real.mjs real-data.sql   Env: DB_HOST DB_PORT DB_USER DB_PASSWORD DB_NAME (or NUXT_DB_*)
import mysql from 'mysql2/promise'
import { readFileSync } from 'fs'
const file = process.argv[2]
if (!file) { console.error('usage: node scripts/import-real.mjs real-data.sql'); process.exit(1) }
const sql = readFileSync(file, 'utf8')
const c = await mysql.createConnection({ host: process.env.DB_HOST || process.env.NUXT_DB_HOST || '127.0.0.1', port: +(process.env.DB_PORT || process.env.NUXT_DB_PORT || 3306), user: process.env.DB_USER || process.env.NUXT_DB_USER || 'jap', password: process.env.DB_PASSWORD || process.env.NUXT_DB_PASSWORD || '', database: process.env.DB_NAME || process.env.NUXT_DB_DATABASE || 'jap', multipleStatements: true })
await c.query(sql)
const [t] = await c.query("SELECT (SELECT COUNT(*) FROM employees) e, (SELECT COUNT(*) FROM employee_bank) b, (SELECT COUNT(*) FROM insurance_members) i, (SELECT COUNT(*) FROM payroll_rows) p, (SELECT COUNT(*) FROM employee_documents) d")
console.log('imported:', JSON.stringify(t[0]))
await c.end()
