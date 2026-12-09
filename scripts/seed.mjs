// usage: node scripts/seed.mjs [--real /path/Employees.csv]  (default: synthetic)
import mysql from 'mysql2/promise'
import bcrypt from 'bcryptjs'
import fs from 'node:fs'
const env = process.env
if (process.argv.includes('--dry-run')) { // parse only: no DB, prints counts, never a value
  const k = process.argv.indexOf('--real'); if (k < 0) { console.error('--dry-run needs --real FILE'); process.exit(2) }
  const rows = parseCsv(fs.readFileSync(process.argv[k+1], 'utf8').replace(/^\uFEFF/, '')); const h = rows.shift()
  const recs = rows.map(r => Object.fromEntries(h.map((x, j) => [x, r[j]]))).filter(o => o.ID)
  const ids = recs.map(o => parseInt(o.ID)); const bad = ids.filter(n => !Number.isFinite(n)).length
  console.log('rows', recs.length, 'bad id', bad, 'duplicate ids', ids.length - new Set(ids).size, 'with JobAr (raw)', recs.filter(o => (o.JobAr||'').trim()).length, 'with JobAr (after bracket strip, what will be stored)', recs.filter(o => String(o.JobAr||'').replace(/\[.*?\]/g,'').trim()).length, 'with gender column', h.includes('Gender') ? 'yes' : 'no', '- nothing written'); process.exit(0)
}
const c = await mysql.createConnection({ host: env.DB_HOST||'127.0.0.1', port: +(env.DB_PORT||3306), user: env.DB_USER||'jap', password: env.DB_PASSWORD||'', database: env.DB_NAME||'jap', multipleStatements: true })
await c.query("SET time_zone = '+04:00'")
await c.query(fs.readFileSync(new URL('../db/schema.sql', import.meta.url), 'utf8'))
// Fresh databases are already on Dubai time with empty salary history, so pre-mark the one-time
// migrate steps to keep `migrate` a no-op on fresh installs (it still upgrades older live DBs).
await c.query('CREATE TABLE IF NOT EXISTS migrate_marks (name VARCHAR(80) PRIMARY KEY, at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP)')
await c.query("INSERT IGNORE INTO migrate_marks (name) VALUES ('tz_shift_dubai_20261209'), ('salary_history_seed_20261209')")
// Users. Passwords come from the environment. The published dev logins (incl. Admin/Admin) exist ONLY when JAP_DEV=1.
const dev = env.JAP_DEV === '1'
const pw = { office: env.JAP_OFFICE_PW || (dev ? 'dev-office-only' : ''), manager: env.JAP_MANAGER_PW || (dev ? 'dev-manager-only' : '') }
if (!pw.office || !pw.manager) { console.error('Set JAP_OFFICE_PW and JAP_MANAGER_PW (or JAP_DEV=1 for the local dev logins).'); process.exit(1) }
const list = [['office','office',pw.office],['manager','manager',pw.manager]]
if (dev) list.push(['Admin','office','Admin']) // DEV ONLY login, as the user said
for (const [u, r, p] of list) {
  await c.execute('INSERT INTO users (username,password_hash,role) VALUES (?,?,?) ON DUPLICATE KEY UPDATE password_hash=VALUES(password_hash), active=1', [u, await bcrypt.hash(p, 12), r])
}
const i = process.argv.indexOf('--real')
// gender only from an explicit column value; unknown stays NULL (never male by default)
const gOf = (v) => { const g = String(v||'').trim().toLowerCase(); return ['f','female','أنثى','انثى'].includes(g) ? 'f' : ['m','male','ذكر'].includes(g) ? 'm' : null }
const d = (s) => (s && /^\d{4}-\d{2}-\d{2}/.test(s) ? s.slice(0,10) : null)
if (i > 0) {
  const replace = process.argv.includes('--replace')
  const txt = fs.readFileSync(process.argv[i+1], 'utf8').replace(/^\uFEFF/, '')
  const rows = parseCsv(txt); const h = rows.shift()
  let n = 0, skipped = 0, bad = 0
  await c.beginTransaction()
  try {
    for (const r of rows) {
      const o = Object.fromEntries(h.map((k, j) => [k, r[j]]))
      if (!o.ID) continue
      const id = parseInt(o.ID)
      if (!Number.isFinite(id)) { bad++; continue }
      const fn = String(id)
      const [ex] = await c.execute('SELECT 1 FROM employees WHERE file_no=?', [fn])
      if (ex.length && !replace) { skipped++; continue }
      const isTest = /\b(test|void(ed)?)\b/i.test(o.Name || '') ? 1 : 0
      await c.execute(`REPLACE INTO employees (file_no,name_en,name_ar,nationality,job_title,job_title_ar,gender,passport_no,passport_expiry,emirates_id_expiry,visa_expiry,date_of_birth,join_date,basic_salary,total_salary,status,is_test,cancelled_on,emirates_id_no) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`,
        [fn, o.Name, o.NameAr||null, o.Nationality||null, o.Job||null, String(o.JobAr||'').replace(/\[.*?\]/g,'').trim()||null, gOf(o.Gender), o.PassportNo||null, d(o.PassportExpiry), d(o.EmiratesIdExpiry), d(o.ResidenceExpiry), d(o.BirthDate), d(o.HireDate), o.BasicSalary||null, o.Salary||null, o.CancelledOn ? 'ended' : 'active', isTest, d(o.CancelledOn), o.EmiratesId||null])
      n++
    }
    await c.execute("INSERT INTO audit_log (user_id,action,entity,entity_id,detail) VALUES (NULL,'import','employee',NULL,?)", [`imported ${n}, skipped existing ${skipped}, bad id ${bad}`])
    await c.commit()
  } catch (e) { await c.rollback(); throw e }
  console.log('imported', n, 'skipped existing', skipped, 'bad id', bad, replace ? '(replace mode)' : '')
} else {
  const names = [['Test Employee One','موظف تجريبي واحد'],['Test Employee Two','موظف تجريبي اثنان'],['Test Employee Three','موظف تجريبي ثلاثة']]
  const days = (n) => new Date(Date.now() + n*86400000).toLocaleDateString('en-CA', { timeZone: 'Asia/Dubai' })
  for (let k = 0; k < 30; k++) {
    const [en, ar] = names[k % 3]
    await c.execute(`REPLACE INTO employees (file_no,name_en,name_ar,nationality,job_title,passport_no,passport_expiry,emirates_id_expiry,visa_expiry,date_of_birth,join_date,basic_salary,total_salary,status) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?)`,
      ['T' + (1000+k), `${en} ${k+1}`, `${ar} ${k+1}`, 'Testland', 'Clerk', 'P'+(5000+k), days(k*20-90), days(k*25-50), days(k*30-200), '1990-01-15', '2020-03-01', 3000, 4000+k*10, k%10===0?'leave':'active'])
  }
  await c.execute("UPDATE employees SET job_title_ar='موظف إداري' WHERE file_no LIKE 'T10%' AND MOD(CAST(SUBSTRING(file_no,2) AS UNSIGNED),2)=0")
  await c.execute("UPDATE employees SET gender='m' WHERE file_no LIKE 'T%'")
  await c.execute("UPDATE employees SET gender='f' WHERE file_no='T1005'")
  // synthetic salary archive (read-only)
await c.execute("INSERT INTO payroll_sources (source_key,month,edition,channel,entity,original_name,source_sheet,rows_count,received,review) VALUES ('test-122-bank','2026-03','1.0','bank','Palace office','Salaries March 2026.xlsx','BANK March 2026',3,'Tue, 10 Mar 2026 13:58:01 +0400','') ON DUPLICATE KEY UPDATE month=VALUES(month)")
await c.execute("INSERT INTO payroll_rows (source_key,source_row,employee_id,name,amount,remark) VALUES ('test-122-bank',2,'T1001','Test Employee One 1',2500,''),('test-122-bank',3,'T1002','Test Employee One 2',2500,''),('test-122-bank',4,'T1003','Test Employee One 3',1800,'advance 500') ON DUPLICATE KEY UPDATE amount=VALUES(amount)")
await c.execute("INSERT INTO payroll_sources (source_key,month,edition,channel,entity,original_name,source_sheet,rows_count,received,review) VALUES ('test-122-prepay','2026-03','1.0','prepay','Palace office','Salaries March 2026.xlsx','SALARY PREPAY March 2026',1,'Tue, 10 Mar 2026 13:58:01 +0400','') ON DUPLICATE KEY UPDATE month=VALUES(month)")
await c.execute("INSERT INTO payroll_rows (source_key,source_row,employee_id,name,amount,remark) VALUES ('test-122-prepay',2,'T1004','Test Employee One 4',1200,'') ON DUPLICATE KEY UPDATE amount=VALUES(amount)")
await c.execute("INSERT INTO employee_bank (file_no,iban,swift,payroll_card,source_month) VALUES ('T1001','AE070331234567890123456','EBILAEAD',NULL,'November 2026'),('T1002',NULL,NULL,'70011579001','November 2026') ON DUPLICATE KEY UPDATE iban=VALUES(iban)")
await c.execute("INSERT INTO insurance_members (file_no,name,relation,category,band,notes) VALUES ('T1001','Test Employee One 1','الموظف','B-DXB','',''),('T1001','Test Wife One','زوجة','B-DXB','','')")
// locked test month (2026-11) so the office lock/reopen flow is verifiable in dev: all rows locked
await c.execute("INSERT INTO payroll_current (month,employee_id,channel,amount,days,remark,status) VALUES ('2026-11','T1001','bank',2500,'','','locked'),('2026-11','T1002','bank',2500,'','','locked'),('2026-11','T1003','bank',1800,'','advance 500','locked'),('2026-11','T1004','prepay',1200,'','','locked') ON DUPLICATE KEY UPDATE status='locked'")
console.log('synthetic seeded')
}
await c.end()
function parseCsv(t){const out=[];let row=[],f='',q=false;for(let i=0;i<t.length;i++){const ch=t[i];if(q){if(ch=='"'){if(t[i+1]=='"'){f+='"';i++}else q=false}else f+=ch}else if(ch=='"')q=true;else if(ch==','){row.push(f);f=''}else if(ch=='\n'){row.push(f.replace(/\r$/,''));out.push(row);row=[];f=''}else f+=ch}if(f||row.length){row.push(f);out.push(row)}return out}
