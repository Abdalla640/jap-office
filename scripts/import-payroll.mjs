// usage: node scripts/import-payroll.mjs <data dir>   (imports PayrollArchiveSources.csv + PayrollArchive.csv into the archive tables; idempotent)
// Real data only - run against the office database, never into the dev/test DB.
import mysql from 'mysql2/promise'
import fs from 'node:fs'
const env = process.env
const dir = process.argv[2]
if (!dir) { console.error('usage: node scripts/import-payroll.mjs <data dir>'); process.exit(2) }
const c = await mysql.createConnection({ host: env.DB_HOST||'127.0.0.1', port: +(env.DB_PORT||3306), user: env.DB_USER||'jap', password: env.DB_PASSWORD||'', database: env.DB_NAME||'jap_office', multipleStatements: true })
await c.query(fs.readFileSync(new URL('../db/schema.sql', import.meta.url), 'utf8'))
const parse = (f) => { const rows = []; const txt = fs.readFileSync(f, 'utf8').replace(/^﻿/, ''); let cur = [''], q = false
  for (let i = 0; i < txt.length; i++) { const ch = txt[i]
    if (q) { if (ch === '"' && txt[i+1] === '"') { cur[cur.length-1] += '"'; i++ } else if (ch === '"') q = false; else cur[cur.length-1] += ch }
    else if (ch === '"') q = true; else if (ch === ',') cur.push(''); else if (ch === '\n' || ch === '\r') { if (ch === '\r' && txt[i+1] === '\n') i++; if (cur.length > 1 || cur[0] !== '') { rows.push(cur); cur = [''] } } else cur[cur.length-1] += ch }
  if (cur.length > 1 || cur[0] !== '') rows.push(cur)
  const h = rows.shift(); return rows.map(r => Object.fromEntries(h.map((x, j) => [String(x).trim(), r[j]]))) }
const sources = parse(dir + '/PayrollArchiveSources.csv')
const rows = parse(dir + '/PayrollArchive.csv')
let ns = 0, nr = 0
for (const s of sources) { if (!s.SourceKey) continue
  await c.execute('INSERT INTO payroll_sources (source_key,month,edition,channel,entity,original_name,source_url,source_sheet,rows_count,received,review) VALUES (?,?,?,?,?,?,?,?,?,?,?) ON DUPLICATE KEY UPDATE month=VALUES(month)', [s.SourceKey, s.Month, s.Edition, s.Channel, s.Entity, s.OriginalName, s.SourceURL, s.SourceSheet, Number(s.Rows)||0, s.Received, s.Review]); ns++ }
for (const r of rows) { if (!r.SourceKey) continue
  await c.execute('INSERT INTO payroll_rows (source_key,source_row,employee_id,name,name_ar,amount,remark) VALUES (?,?,?,?,?,?,?)', [r.SourceKey, Number(r.SourceRow)||0, r.EmployeeID, r.Name, r.NameAr, r.Amount === '' ? null : Number(r.Amount), r.Remark]); nr++ }
console.log('imported sources', ns, 'rows', nr)
await c.end()
