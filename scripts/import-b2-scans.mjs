// Import B2-stored scans into employee_documents from the host manifest CSV.
// usage: node scripts/import-b2-scans.mjs --csv /path/manifest.csv [--skip /path/relayed-names.txt] [--apply]
// Without --apply it prints the plan only (dry run).
// Mapping (his decision, option b): _ins -> insurance, portrait/standalone_photo -> photo,
// old_* historical scans -> extra "other" pages. Files whose (file_no,kind) already exists are
// APPENDED as new page_no rows (never overwrite). Dedupe: by b2_key already imported, and by
// file name against an optional skip list (names already relayed into live blobs).
import mysql from 'mysql2/promise'
import fs from 'node:fs'
const env = process.env
const argv = process.argv.slice(2)
const at = (f) => { const i = argv.indexOf(f); return i >= 0 ? argv[i + 1] : '' }
const csvPath = at('--csv')
const skipPath = at('--skip')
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
const natKey = (s) => String(s).replace(/\d+/g, (m) => m.padStart(12, '0'))
const kindOf = (code, name) => {
  const s = String(name).toLowerCase()
  if (s.startsWith('old_')) return 'other'
  if (s.includes('_ins')) return 'insurance'
  if (s.includes('portrait') || s.includes('photo')) return 'photo'
  if (code === 'eid') return s.includes('back') ? 'eid_back' : 'eid_front'
  if (code === 'pass') return 'passport'
  if (code === 'res') return 'residence'
  if (code === 'contract') return 'contract'
  return 'other'
}
const mimeOf = (name) => /\.pdf$/i.test(name) ? 'application/pdf' : (/\.png$/i.test(name) ? 'image/png' : 'image/jpeg')

const skipNames = new Set(skipPath ? fs.readFileSync(skipPath, 'utf8').split('\n').map(x => x.trim()).filter(Boolean) : [])
const rows = parse(fs.readFileSync(csvPath, 'utf8')).slice(1).filter(r => r.length >= 6 && r[0])
const c = await mysql.createConnection({ host: env.DB_HOST || '127.0.0.1', port: +(env.DB_PORT || 3306), socketPath: env.DBSOCK || undefined, user: env.DB_USER || 'jap', password: env.DB_PASSWORD || 'devpw', database: env.DB_DATABASE || env.NUXT_DB_DATABASE || 'jap' })
const [imported] = await c.query("SELECT b2_key FROM employee_documents WHERE storage='b2' AND b2_key IS NOT NULL")
const haveKey = new Set(imported.map((r) => r.b2_key))
const [maxPages] = await c.query('SELECT file_no, kind, MAX(page_no) AS mp FROM employee_documents GROUP BY file_no, kind')
const nextPage = new Map(maxPages.map((r) => [`${r.file_no}|${r.kind}`, Number(r.mp) + 1]))

let skippedName = 0, skippedKey = 0
const pairs = new Map()
for (const [file_no, kind_code, name, b2_key] of rows) {
  if (skipNames.has(name)) { skippedName++; continue }
  if (haveKey.has(b2_key)) { skippedKey++; continue }
  const kind = kindOf(kind_code, name)
  const k = `${file_no}|${kind}`
  if (!pairs.has(k)) pairs.set(k, [])
  pairs.get(k).push({ file_no, kind, name, b2_key, mime: mimeOf(name) })
}
let pages = 0, appended = 0
for (const list of pairs.values()) {
  list.sort((a, b) => natKey(a.name) < natKey(b.name) ? -1 : 1)
  pages += list.length
  if (nextPage.has(`${list[0].file_no}|${list[0].kind}`)) appended += list.length
}
console.log(`plan: ${pairs.size} (file_no,kind) docs, ${pages} pages (${appended} appended to existing kinds), ${skippedName} skipped by name, ${skippedKey} already imported`)
if (apply) {
  await c.beginTransaction()
  try {
    let n = 0
    for (const list of pairs.values()) {
      const k = `${list[0].file_no}|${list[0].kind}`
      let p = nextPage.get(k) || 1
      for (const d of list) {
        await c.execute("INSERT INTO employee_documents (file_no,kind,page_no,storage,b2_key,mime,data,uploaded_by) VALUES (?,?,?,'b2',?,?,'',NULL)", [d.file_no, d.kind, p++, d.b2_key, d.mime])
        n++
      }
    }
    await c.execute("INSERT INTO audit_log (user_id, action, entity, entity_id, detail) VALUES (NULL,'document_bulk','employee','b2',?)", [`b2 import ${n} pages in ${pairs.size} docs`])
    await c.commit()
    console.log(`applied: ${n} pages inserted`)
  } catch (e) { try { await c.rollback() } catch {} throw e }
}
await c.end()
