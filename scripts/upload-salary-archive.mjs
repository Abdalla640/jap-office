// Install the prepared salary-archive original files into the live site (private DB storage).
// Usage: JAP_COOKIE='jap_sid=...' node scripts/upload-salary-archive.mjs --list archive-install-list.json --dir /path/to/salary-archive [--base https://codeixi.com]
// Only install / edition_superseded / install_support rows are sent (Stable + quarantine never).
// Idempotent: the server dedupes by sha256, so re-running is safe.
import fs from 'node:fs'
import path from 'node:path'
import { createHash } from 'node:crypto'
const arg = (n, d) => { const i = process.argv.indexOf(n); return i > 0 ? process.argv[i + 1] : d }
const base = (arg('--base', process.env.JAP_BASE || 'https://codeixi.com')).replace(/\/$/, '')
const list = JSON.parse(fs.readFileSync(arg('--list', 'archive-install-list.json'), 'utf8'))
const dir = arg('--dir', '.')
const cookie = process.env.JAP_COOKIE || ''
if (!cookie) { console.error('Set JAP_COOKIE to the office session cookie (jap_sid=...)'); process.exit(1) }
const statusOf = { install: 'final', edition_superseded: 'superseded', install_support: 'support' }
const rows = list.filter(r => statusOf[r.action])
console.log('to install:', rows.length)
let inserted = 0, existed = 0
for (const r of rows) {
  const buf = fs.readFileSync(path.join(dir, r.rel_path))
  const sha256 = createHash('sha256').update(buf).digest('hex')
  const res = await fetch(base + '/api/payroll/archive-files', {
    method: 'POST',
    headers: { 'content-type': 'application/json', cookie },
    body: JSON.stringify({ month: r.month, channel: r.channel, status: statusOf[r.action], filename: r.filename, email_date: r.email_date, note: r.note || '', sha256, data: buf.toString('base64') }),
  })
  if (!res.ok) { console.error('FAILED', r.rel_path, res.status, await res.text()); process.exit(1) }
  const j = await res.json()
  j.existed ? existed++ : inserted++
}
console.log('inserted', inserted, 'already there', existed)
const chk = await fetch(base + '/api/payroll/archive-files', { headers: { cookie } })
console.log('live summary:', JSON.stringify((await chk.json()).summary))
