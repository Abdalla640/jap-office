// usage: node scripts/import-insurance.mjs <data dir>   (imports Insurance.csv into insurance_members; idempotent by source_ref)
// Real data only - run against the office database, never into the dev/test DB. Gender imported only when present (never defaulted).
import mysql from 'mysql2/promise'
import fs from 'node:fs'
const env = process.env
const dir = process.argv[2]
if (!dir) { console.error('usage: node scripts/import-insurance.mjs <data dir>'); process.exit(2) }
const c = await mysql.createConnection({ host: env.DB_HOST||'127.0.0.1', port: +(env.DB_PORT||3306), user: env.DB_USER||'jap', password: env.DB_PASSWORD||'', database: env.DB_NAME||'jap_office', multipleStatements: true })
await c.query(fs.readFileSync(new URL('../db/schema.sql', import.meta.url), 'utf8'))
const parse = (f) => { const rows = []; const txt = fs.readFileSync(f, 'utf8').replace(/^﻿/, ''); let cur = [''], q = false
  for (let i = 0; i < txt.length; i++) { const ch = txt[i]
    if (q) { if (ch === '"' && txt[i+1] === '"') { cur[cur.length-1] += '"'; i++ } else if (ch === '"') q = false; else cur[cur.length-1] += ch }
    else if (ch === '"') q = true; else if (ch === ',') cur.push(''); else if (ch === '\n' || ch === '\r') { if (ch === '\r' && txt[i+1] === '\n') i++; if (cur.length > 1 || cur[0] !== '') { rows.push(cur); cur = [''] } } else cur[cur.length-1] += ch }
  if (cur.length > 1 || cur[0] !== '') rows.push(cur)
  const h = rows.shift(); return rows.map(r => Object.fromEntries(h.map((x, j) => [String(x).trim(), r[j]]))) }
const rows = parse(dir + '/Insurance.csv')
await c.execute("DELETE FROM insurance_members WHERE source_ref<>''")
let n = 0
for (const r of rows) { if (!r.EmpNo || !r.ID) continue
  const g = String(r.Gender || '').trim().toLowerCase()
  await c.execute('INSERT INTO insurance_members (file_no,name,relation,category,gender,dob,nationality,passport,eid,job,band,notes,source_ref) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?)', [r.EmpNo, r.Name || '', r.Relation || '', r.Category || '', g === 'm' || g === 'f' ? g : null, /^\d{4}-\d{2}-\d{2}$/.test(r.DOB || '') ? r.DOB : null, r.Nationality || '', r.Passport || '', r.EID || '', r.Job || '', r.Band || '', r.Notes || '', r.ID]); n++ }
console.log('imported insurance members', n)
await c.end()
