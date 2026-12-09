// Import B2-stored scans into employee_documents from the host manifest CSV.
// usage: node scripts/import-b2-scans.mjs --csv /path/manifest.csv [--apply]
// Without --apply it prints the plan only (dry run). Skips any (file_no, kind) already stored.
import mysql from 'mysql2/promise'
import fs from 'node:fs'
const env = process.env
const argv = process.argv.slice(2)
const csvPath = argv[argv.indexOf('--csv') + 1] || ''
const apply = argv.includes('--apply')
if (!csvPath) { console.error('missing --csv'); process.exit(1) }

const parse = (s) => {
  const rows = []; let row = [], cur = '', q = false
  for (let i = 0; i < s.length; i++) {
    const c = s[i]
    if (q) { if (c === '"') { if (s[i + 1] === '"') { cur += '"'; i++ } else q = false } else cur += c }
    else if (c === '"') q = true
    else if (c === ',') { row.push(cur); cur = '' }
    else if (c === '\n') { row.push(cur); rows.push(row); row = []; cur = '' }
    else if (c !== '\r') cur += c
  }
  if (cur || row.length) { row.push(cur); rows.push(row) }
  return rows
}
const natKey = (s) => s.replace(/\d+/g, (m) => m.padStart(12, '0'))
const kindOf = (code, name) => {
  const s = String(name).toLowerCase()
  if (code === 'eid') return s.includes('back') ? 'eid_back' : 'eid_front'
  if (code === 'pass') return 'passport'
  if (code === 'res') return 'residence'
  if (code === 'contract') return 'contract'
  return 'other'
}
const mimeOf = (name) => /\.pdf$/i.test(name) ? 'application/pdf' : (/\.png$/i.test(name) ? 'image/png' : 'image/jpeg')

const raw = fs.readFileSync(csvPath, 'utf8')
const rows = parse(raw).slice(1).filter(r => r.length >= 6 && r[0])
const c = await mysql.createConnection({ host: env.DB_HOST || '127.0.0.1', port: +(env.DB_PORT || 3306), socketPath: env.DBSOCK || undefined, user: env.DB_USER || 'jap', password: env.DB_PASSWORD || 'devpw', database: env.DB_DATABASE || env.NUXT_DB_DATABASE || 'jap' })
const [existing] = await c.query('SELECT DISTINCT file_no, kind FROM employee_documents') as any
const have = new Set(existing.map((r) => `${r.file_no}|${r.kind}`))
const pairs = new Map()
let skippedDup = 0
for (const [file_no, kind_code, name, b2_key, size, sha1] of rows) {
  const kind = kindOf(kind_code, name)
  if (have.has(`${file_no}|${kind}`)) { skippedDup++; continue }
  const k = `${file_no}|${kind}`
  if (!pairs.has(k)) pairs.set(k, [])
  pairs.get(k).push({ file_no, kind, name, b2_key, mime: mimeOf(name) })
}
let docs = 0, pages = 0
for (const list of pairs.values()) {
  list.sort((a, b) => natKey(a.name) < natKey(b.name) ? -1 : 1)
  docs++; pages += list.length
}
console.log(`plan: ${pairs.size} new (file_no,kind) docs, ${pages} pages, ${skippedDup} files skipped (kind already stored)`)
if (apply) {
  const conn = await c.getConnection()
  try {
    await conn.beginTransaction()
    let n = 0
    for (const list of pairs.values()) {
      let p = 1
      for (const d of list) {
        await conn.execute("INSERT INTO employee_documents (file_no,kind,page_no,storage,b2_key,mime,data,uploaded_by) VALUES (?,?,?,'b2',?,?,'',NULL)", [d.file_no, d.kind, p++, d.b2_key, d.mime])
        n++
      }
    }
    await conn.execute("INSERT INTO audit_log (user_id, action, entity, entity_id, detail) VALUES (NULL,'document_bulk','employee','b2',?)", [`b2 import ${n} pages in ${pairs.size} docs`])
    await conn.commit()
    console.log(`applied: ${n} pages inserted`)
  } catch (e) { try { await conn.rollback() } catch {}; throw e } finally { conn.release() }
}
await c.end()
