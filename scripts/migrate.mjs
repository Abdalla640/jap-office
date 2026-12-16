// usage: node scripts/migrate.mjs [--csv /path/Employees.csv]
// Brings an EXISTING database up to the current schema. Every step checks information_schema first, so it is safe to run any number of times
// and on any older generation (8g, 8i or later). Fresh databases get everything from db/schema.sql (node scripts/seed.mjs).
import mysql from 'mysql2/promise'
import fs from 'node:fs'
const env = process.env
const c = await mysql.createConnection({ host: env.DB_HOST || '127.0.0.1', port: +(env.DB_PORT || 3306), user: env.DB_USER || 'jap', password: env.DB_PASSWORD || '', database: env.DB_NAME || 'jap' })
await c.query("SET time_zone = '+04:00'")
const db = env.DB_NAME || 'jap'
const hasCol = async (t, col) => (await c.query('SELECT 1 FROM information_schema.columns WHERE table_schema=? AND table_name=? AND column_name=?', [db, t, col]))[0].length > 0
const hasIdx = async (t, idx) => (await c.query('SELECT 1 FROM information_schema.statistics WHERE table_schema=? AND table_name=? AND index_name=?', [db, t, idx]))[0].length > 0
const done = []
const step = async (name, test, sql) => { if (!(await test())) { await c.query(sql); done.push(name) } }
await step('employee_documents', async () => (await c.query('SELECT 1 FROM information_schema.tables WHERE table_schema=? AND table_name=?', [db, 'employee_documents']))[0].length > 0, `CREATE TABLE employee_documents (
  id INT AUTO_INCREMENT PRIMARY KEY,
  file_no VARCHAR(20) NOT NULL,
  kind VARCHAR(20) NOT NULL,
  mime VARCHAR(20) NOT NULL,
  data MEDIUMBLOB NOT NULL,
  page_no INT NOT NULL DEFAULT 1,
  storage VARCHAR(8) NOT NULL DEFAULT 'db',
  b2_key VARCHAR(512) NULL,
  uploaded_by INT NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  UNIQUE KEY uq_file_kind_page (file_no, kind, page_no)
)`)
for (const [t, ddl] of [['payroll_current', `CREATE TABLE payroll_current (id INT AUTO_INCREMENT PRIMARY KEY, month VARCHAR(7) NOT NULL, employee_id VARCHAR(20) NOT NULL, channel ENUM('bank','prepay','cash') NOT NULL DEFAULT 'bank', amount DECIMAL(12,2) NOT NULL DEFAULT 0, days VARCHAR(10) NOT NULL DEFAULT '', remark VARCHAR(300) NOT NULL DEFAULT '', status ENUM('draft','locked') NOT NULL DEFAULT 'draft', UNIQUE KEY uq_month_emp (month, employee_id))`], ['payroll_sources', `CREATE TABLE payroll_sources (source_key VARCHAR(60) PRIMARY KEY, month VARCHAR(7) NOT NULL, edition VARCHAR(10) NOT NULL DEFAULT '', channel VARCHAR(20) NOT NULL DEFAULT '', entity VARCHAR(60) NOT NULL DEFAULT '', original_name VARCHAR(200) NOT NULL DEFAULT '', source_url VARCHAR(400) NOT NULL DEFAULT '', source_sheet VARCHAR(200) NOT NULL DEFAULT '', rows_count INT NOT NULL DEFAULT 0, received VARCHAR(60) NOT NULL DEFAULT '', review VARCHAR(200) NOT NULL DEFAULT '', INDEX (month))`], ['payroll_rows', `CREATE TABLE payroll_rows (id INT AUTO_INCREMENT PRIMARY KEY, source_key VARCHAR(60) NOT NULL, source_row INT NOT NULL DEFAULT 0, employee_id VARCHAR(20) NOT NULL DEFAULT '', name VARCHAR(200) NOT NULL DEFAULT '', name_ar VARCHAR(200) NOT NULL DEFAULT '', amount DECIMAL(12,2) NULL, remark VARCHAR(300) NOT NULL DEFAULT '', INDEX (source_key))`]]) {
  await step(t, async () => (await c.query('SELECT 1 FROM information_schema.tables WHERE table_schema=? AND table_name=?', [db, t]))[0].length > 0, ddl)
}
await step('employees_residence_file_no', async () => await hasCol('employees', 'residence_file_no'), 'ALTER TABLE employees ADD COLUMN residence_file_no VARCHAR(40) NULL AFTER total_salary')
await step('employee_bank', async () => (await c.query('SELECT 1 FROM information_schema.tables WHERE table_schema=? AND table_name=?', [db, 'employee_bank']))[0].length > 0, `CREATE TABLE employee_bank (
  file_no VARCHAR(20) PRIMARY KEY,
  iban VARCHAR(40) NULL,
  swift VARCHAR(20) NULL,
  payroll_card VARCHAR(40) NULL,
  source_month VARCHAR(20) NULL,
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
)`)
await step('employee_emails', async () => (await c.query('SELECT 1 FROM information_schema.tables WHERE table_schema=? AND table_name=?', [db, 'employee_emails']))[0].length > 0, `CREATE TABLE employee_emails (id INT AUTO_INCREMENT PRIMARY KEY, file_no VARCHAR(20) NOT NULL, at DATETIME NULL, to_addr VARCHAR(200) NOT NULL DEFAULT '', subject VARCHAR(300) NOT NULL DEFAULT '', body MEDIUMTEXT NULL, ref VARCHAR(120) NOT NULL DEFAULT '', status VARCHAR(40) NOT NULL DEFAULT '', INDEX idx_ee (file_no))`)
await step('employees_eid', async () => hasCol('employees','emirates_id_no'), `ALTER TABLE employees ADD COLUMN emirates_id_no VARCHAR(40) NULL`)
await step('employee_documents_batch', async () => hasCol('employee_documents','batch'), `ALTER TABLE employee_documents ADD COLUMN batch VARCHAR(20) NULL`)
await step('employee_documents_page_no', async () => hasCol('employee_documents','page_no'), `ALTER TABLE employee_documents ADD COLUMN page_no INT NOT NULL DEFAULT 1`)
await step('employee_documents_storage', async () => hasCol('employee_documents','storage'), `ALTER TABLE employee_documents ADD COLUMN storage VARCHAR(8) NOT NULL DEFAULT 'db'`)
await step('employee_documents_b2_key', async () => hasCol('employee_documents','b2_key'), `ALTER TABLE employee_documents ADD COLUMN b2_key VARCHAR(512) NULL`)
await step('employee_documents_uq', async () => hasIdx('employee_documents','uq_file_kind_page'), `ALTER TABLE employee_documents DROP INDEX uq_file_kind, ADD UNIQUE KEY uq_file_kind_page (file_no, kind, page_no)`)
await step('employee_documents_deleted_at', async () => hasCol('employee_documents','deleted_at'), `ALTER TABLE employee_documents ADD COLUMN deleted_at DATETIME NULL`)
await step('employee_documents_deleted_by', async () => hasCol('employee_documents','deleted_by'), `ALTER TABLE employee_documents ADD COLUMN deleted_by INT NULL`)
await step('employee_documents_uq_deleted', async () => {
  const [r] = await c.query(`SELECT COUNT(*) n FROM information_schema.statistics WHERE table_schema=? AND table_name='employee_documents' AND index_name='uq_file_kind_page' AND column_name='deleted_at'`, [db])
  return Number(r[0]?.n) > 0
}, `ALTER TABLE employee_documents DROP INDEX uq_file_kind_page, ADD UNIQUE KEY uq_file_kind_page (file_no, kind, page_no, deleted_at)`)
await step('employee_documents_live_uq', async () => hasCol('employee_documents','live_uq'), `ALTER TABLE employee_documents ADD COLUMN live_uq VARCHAR(64) GENERATED ALWAYS AS (IF(deleted_at IS NULL, CONCAT(file_no,'|',kind,'|',page_no), NULL)) VIRTUAL, ALGORITHM=INSTANT`)
await step('employee_documents_uq_live_doc', async () => hasIdx('employee_documents','uq_live_doc'), `ALTER TABLE employee_documents ADD UNIQUE KEY uq_live_doc (live_uq), ALGORITHM=INPLACE, LOCK=NONE`)
await step('employee_documents_fkp_nonunique', async () => {
  const [r] = await c.query(`SELECT COUNT(*) n FROM information_schema.statistics WHERE table_schema=? AND table_name='employee_documents' AND index_name='uq_file_kind_page' AND non_unique=1`, [db])
  return Number(r[0]?.n) > 0
}, `ALTER TABLE employee_documents DROP INDEX uq_file_kind_page, ADD KEY uq_file_kind_page (file_no, kind, page_no, deleted_at)`)
await step('employees_notes', async () => hasCol('employees','notes'), `ALTER TABLE employees ADD COLUMN notes TEXT NULL`)
await step('employees_passport_issue', async () => hasCol('employees','passport_issue'), `ALTER TABLE employees ADD COLUMN passport_issue VARCHAR(20) NULL`)
await step('employees_visa_from', async () => hasCol('employees','visa_from'), `ALTER TABLE employees ADD COLUMN visa_from VARCHAR(20) NULL`)
await step('employees_phone_dubai', async () => hasCol('employees','phone_dubai'), `ALTER TABLE employees ADD COLUMN phone_dubai VARCHAR(40) NULL`)
await step('employees_phone_home', async () => hasCol('employees','phone_home'), `ALTER TABLE employees ADD COLUMN phone_home VARCHAR(40) NULL`)
await step('insurance_members', async () => (await c.query('SELECT 1 FROM information_schema.tables WHERE table_schema=? AND table_name=?', [db, 'insurance_members']))[0].length > 0, `CREATE TABLE insurance_members (
  id INT AUTO_INCREMENT PRIMARY KEY,
  file_no VARCHAR(20) NOT NULL,
  name VARCHAR(200) NOT NULL DEFAULT '',
  relation VARCHAR(80) NOT NULL DEFAULT '',
  category VARCHAR(40) NOT NULL DEFAULT '',
  gender CHAR(1) NULL,
  dob DATE NULL,
  nationality VARCHAR(80) NOT NULL DEFAULT '',
  passport VARCHAR(40) NOT NULL DEFAULT '',
  eid VARCHAR(40) NOT NULL DEFAULT '',
  job VARCHAR(120) NOT NULL DEFAULT '',
  band VARCHAR(40) NOT NULL DEFAULT '',
  notes VARCHAR(400) NOT NULL DEFAULT '',
  source_ref VARCHAR(100) NOT NULL DEFAULT '',
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  INDEX (file_no)
)`)
await step('budget_months', async () => (await c.query('SELECT 1 FROM information_schema.tables WHERE table_schema=? AND table_name=?', [db, 'budget_months']))[0].length > 0, `CREATE TABLE budget_months (
  month VARCHAR(7) PRIMARY KEY,
  planned DECIMAL(12,2) NOT NULL DEFAULT 0,
  note VARCHAR(200) NOT NULL DEFAULT ''
)`)
await step('employees_under_renewal', async () => await hasCol('employees', 'under_renewal'), "ALTER TABLE employees ADD COLUMN under_renewal TINYINT(1) NOT NULL DEFAULT 0 AFTER residence_file_no")
await step('hr_documents', async () => (await c.query('SELECT 1 FROM information_schema.tables WHERE table_schema=? AND table_name=?', [db, 'hr_documents']))[0].length > 0, `CREATE TABLE hr_documents (
  id INT AUTO_INCREMENT PRIMARY KEY,
  kind VARCHAR(40) NOT NULL DEFAULT 'email',
  to_email VARCHAR(200) NOT NULL DEFAULT '',
  subject VARCHAR(300) NOT NULL DEFAULT '',
  body MEDIUMTEXT NULL,
  attachment_name VARCHAR(300) NOT NULL DEFAULT '',
  attachment_content MEDIUMTEXT NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
)`)
await step('backup_emails', async () => (await c.query('SELECT 1 FROM information_schema.tables WHERE table_schema=? AND table_name=?', [db, 'backup_emails']))[0].length > 0, `CREATE TABLE backup_emails (
  id INT AUTO_INCREMENT PRIMARY KEY,
  to_email VARCHAR(200) NOT NULL DEFAULT '',
  subject VARCHAR(300) NOT NULL DEFAULT '',
  status VARCHAR(20) NOT NULL DEFAULT '',
  error VARCHAR(400) NOT NULL DEFAULT '',
  sent_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
)`)
await step('letters.series', async () => await hasCol('letters', 'series'), 'ALTER TABLE letters ADD COLUMN series VARCHAR(4) NULL AFTER serial')
await c.query("UPDATE letters SET series = CASE WHEN ref_no LIKE 'Ref:JAP/IN/%' THEN 'IN' WHEN ref_no LIKE 'Ref:JAP/OUT/%' THEN 'OUT' ELSE NULL END WHERE ref_no IS NOT NULL AND series IS NULL")
if (await hasIdx('letters', 'ix_year_serial')) { await c.query('ALTER TABLE letters DROP INDEX ix_year_serial'); done.push('drop ix_year_serial') }
if (!(await hasIdx('letters', 'uq_series_year_serial'))) {
  const [dups] = await c.query("SELECT series, year, serial, COUNT(*) n, GROUP_CONCAT(ref_no SEPARATOR ' ; ') refs FROM letters WHERE series IS NOT NULL GROUP BY series, year, serial HAVING n > 1")
  if (dups.length) { console.error('STOPPED: ' + dups.length + ' duplicate (series, year, serial) group(s). Nothing was changed for the unique key. Groups:'); for (const d of dups) console.error(`  ${d.series}/${d.year}/${d.serial} x${d.n}: ${d.refs}`); console.error('Fix them (void or renumber) and run migrate again. Steps done so far: ' + (done.join(', ') || 'none')); await c.end(); process.exit(1) }
  await c.query('ALTER TABLE letters ADD UNIQUE KEY uq_series_year_serial (series, year, serial)'); done.push('letters.uq_series_year_serial')
}
await step('letters.approval', async () => await hasCol('letters', 'approval'), 'ALTER TABLE letters ADD COLUMN approval VARCHAR(12) NULL')
await step('letters.lh_top', async () => await hasCol('letters', 'lh_top'), 'ALTER TABLE letters ADD COLUMN lh_top MEDIUMTEXT NULL')
await step('letters.lh_foot', async () => await hasCol('letters', 'lh_foot'), 'ALTER TABLE letters ADD COLUMN lh_foot MEDIUMTEXT NULL')
await step('employees.gender', async () => await hasCol('employees', 'gender'), 'ALTER TABLE employees ADD COLUMN gender CHAR(1) NULL AFTER nationality')
await step('employees.cancelled_on', async () => await hasCol('employees', 'cancelled_on'), 'ALTER TABLE employees ADD COLUMN cancelled_on DATE NULL AFTER is_test')
const have = new Set((await c.query("SELECT table_name n FROM information_schema.tables WHERE table_schema=DATABASE()"))[0].map(r => String(r.n || r.N).toLowerCase()))
const newT = ['type_styles', 'letter_templates', 'saved_addressees', 'undo_log', 'request_events', 'letterhead_images', 'leave_records', 'payroll_snapshots', 'salary_history', 'app_settings', 'user_table_prefs'].filter(t => !have.has(t))
for (const q of ['CREATE TABLE IF NOT EXISTS app_settings (\n  k VARCHAR(60) NOT NULL PRIMARY KEY,\n  v VARCHAR(300) NOT NULL,\n  updated_by INT NULL,\n  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP\n)', 'CREATE TABLE IF NOT EXISTS type_styles (\n  type VARCHAR(40) NOT NULL PRIMARY KEY,\n  font_size DECIMAL(4,1) NULL,\n  font_family VARCHAR(60) NULL,\n  updated_by INT NULL,\n  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP\n)', "CREATE TABLE IF NOT EXISTS leave_records (\n  id INT AUTO_INCREMENT PRIMARY KEY,\n  letter_id INT NOT NULL UNIQUE,\n  employee_file_no VARCHAR(20) NOT NULL,\n  ltype VARCHAR(12) NOT NULL,\n  start_date DATE NOT NULL,\n  end_date DATE NOT NULL,\n  exception_reason VARCHAR(300) NULL,\n  INDEX idx_leave_emp (employee_file_no)\n)", "CREATE TABLE IF NOT EXISTS letterhead_images (\n  kind VARCHAR(8) NOT NULL PRIMARY KEY,\n  mime VARCHAR(20) NOT NULL,\n  data MEDIUMBLOB NOT NULL,\n  updated_by INT NULL,\n  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP\n)", "CREATE TABLE IF NOT EXISTS request_events (\n  id INT AUTO_INCREMENT PRIMARY KEY,\n  letter_id INT NOT NULL,\n  action VARCHAR(20) NOT NULL,\n  user_id INT NULL,\n  reason VARCHAR(300) NULL,\n  at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,\n  INDEX idx_re_letter (letter_id)\n)", "CREATE TABLE IF NOT EXISTS undo_log (\n  id INT AUTO_INCREMENT PRIMARY KEY,\n  user_id INT NULL,\n  action VARCHAR(40) NOT NULL,\n  entity_id VARCHAR(60) NULL,\n  label VARCHAR(200) NULL,\n  before_json MEDIUMTEXT NOT NULL,\n  undone TINYINT NOT NULL DEFAULT 0,\n  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP\n)", "CREATE TABLE IF NOT EXISTS saved_addressees (\n  id INT AUTO_INCREMENT PRIMARY KEY,\n  name_en VARCHAR(160) NOT NULL,\n  name_ar VARCHAR(160) NOT NULL,\n  created_by INT NOT NULL,\n  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP\n)", 'CREATE TABLE IF NOT EXISTS payroll_snapshots (\n  month VARCHAR(7) NOT NULL PRIMARY KEY,\n  data MEDIUMTEXT NOT NULL,\n  created_by INT NULL,\n  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP\n)', "CREATE TABLE IF NOT EXISTS salary_history (\n  id INT AUTO_INCREMENT PRIMARY KEY,\n  file_no VARCHAR(20) NOT NULL,\n  basic_salary DECIMAL(12,2) NULL,\n  total_salary DECIMAL(12,2) NULL,\n  effective_from DATE NOT NULL,\n  reason VARCHAR(300) NOT NULL DEFAULT '',\n  created_by INT NULL,\n  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,\n  INDEX idx_sh_emp (file_no)\n)", "CREATE TABLE IF NOT EXISTS user_table_prefs (\n  user_id INT NOT NULL,\n  table_key VARCHAR(40) NOT NULL,\n  prefs TEXT NOT NULL,\n  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,\n  PRIMARY KEY (user_id, table_key)\n)", "CREATE TABLE IF NOT EXISTS letter_templates (\n  id INT AUTO_INCREMENT PRIMARY KEY,\n  name VARCHAR(120) NOT NULL,\n  type VARCHAR(20) NOT NULL,\n  body_html MEDIUMTEXT NOT NULL,\n  body_dir ENUM('rtl','ltr') NOT NULL DEFAULT 'ltr',\n  created_by INT NOT NULL,\n  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP\n)"]) await c.query(q)
if (newT.length) done.push(newT.join(', ') + ' (created)')
// Backfill leaving dates from the source CSV (only where the column is still empty). Gender is not in the source file: the office sets it per employee.
const i = process.argv.indexOf('--csv')
if (i > 0) {
  const lines = parseCsv(fs.readFileSync(process.argv[i + 1], 'utf8').replace(/^\uFEFF/, ''))
  const head = lines.shift(); const idI = head.indexOf('ID'), cI = head.indexOf('CancelledOn'); let n = 0
  for (const f of lines) { const d = (f[cI] || '').slice(0, 10); if (f[idI] && /^\d{4}-\d{2}-\d{2}$/.test(d)) { const [r] = await c.query('UPDATE employees SET cancelled_on=? WHERE file_no=? AND cancelled_on IS NULL', [d, String(parseInt(f[idI]))]); n += r.affectedRows } }
  console.log('cancelled_on backfilled:', n)
}
// One-time timezone shift (2026-12-09): rows written before the pool ran at +04:00 are UTC wall-clock. Shift all durable
// display timestamps +4 hours so they read as Dubai time. Runs exactly once (migrate_marks marker), so it MUST run before
// the new +04:00 app code writes any row — the normal flow (migrate, then restart) guarantees that.
await c.query('CREATE TABLE IF NOT EXISTS migrate_marks (name VARCHAR(80) PRIMARY KEY, at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP)')
{
  const [m] = await c.query("SELECT 1 FROM migrate_marks WHERE name='tz_shift_dubai_20261209'")
  if (!m.length) {
    const shifts = [
      ['users', ['created_at']], ['employees', ['created_at']],
      ['letters', ['created_at', 'updated_at', 'issued_at', 'voided_at']], ['audit_log', ['at']],
      ['letter_templates', ['created_at']], ['saved_addressees', ['created_at']], ['undo_log', ['created_at']],
      ['request_events', ['at']], ['employee_documents', ['created_at', 'deleted_at']], ['payroll_current', ['created_at']],
      ['insurance_members', ['created_at']], ['backup_emails', ['sent_at']], ['payroll_snapshots', ['created_at']],
      ['salary_history', ['created_at']], ['app_settings', ['updated_at']], ['type_styles', ['updated_at']],
      ['letterhead_images', ['updated_at']], ['employee_bank', ['updated_at']],
    ]
    let total = 0
    for (const [t, cols] of shifts) {
      const has = (await c.query('SELECT 1 FROM information_schema.tables WHERE table_schema=? AND table_name=?', [db, t]))[0].length > 0
      if (!has) continue
      for (const col of cols) {
        const [r] = await c.query(`UPDATE \`${t}\` SET \`${col}\`=\`${col}\` + INTERVAL 4 HOUR WHERE \`${col}\` IS NOT NULL`)
        total += r.affectedRows || 0
      }
    }
    await c.query("INSERT INTO migrate_marks (name) VALUES ('tz_shift_dubai_20261209')")
    done.push(`tz_shift_dubai (${total} values)`)
  }
}
// One-time salary-history seed: every employee without any history row gets an 'initial' row with the
// current basic/total, effective from the joining date. Runs exactly once (migrate_marks marker).
// Host: take a DB snapshot before deploying a build that includes this step, and compare the
// salary_history count before/after (the migrate line prints both).
{
  const [m] = await c.query("SELECT 1 FROM migrate_marks WHERE name='salary_history_seed_20261209'")
  if (!m.length) {
    const [before] = await c.query('SELECT COUNT(*) n FROM salary_history')
    const [r] = await c.query(`INSERT INTO salary_history (file_no, basic_salary, total_salary, effective_from, reason)
      SELECT e.file_no, e.basic_salary, e.total_salary, e.join_date, 'initial' FROM employees e
      WHERE e.join_date IS NOT NULL AND NOT EXISTS (SELECT 1 FROM salary_history s WHERE s.file_no = e.file_no)`)
    const [after] = await c.query('SELECT COUNT(*) n FROM salary_history')
    await c.query("INSERT INTO migrate_marks (name) VALUES ('salary_history_seed_20261209')")
    done.push(`salary_history_seed (${r.affectedRows || 0} inserted, total ${before[0].n} -> ${after[0].n})`)
  }
}
// Batch 42L (Muse 3-point integration, approved by him 2026-12-09):
// 1) letters.voided_by — who voided (voided_at/void_reason already existed)
await step('letters_voided_by', async () => await hasCol('letters', 'voided_by'), "ALTER TABLE letters ADD COLUMN voided_by VARCHAR(100) NULL AFTER void_reason")
// 2) payroll month state (bank-file-sent guard) + reopen reason on snapshots
await step('payroll_month_state', async () => (await c.query('SELECT 1 FROM information_schema.tables WHERE table_schema=? AND table_name=?', [db, 'payroll_month_state']))[0].length > 0, `CREATE TABLE payroll_month_state (
  month VARCHAR(7) NOT NULL PRIMARY KEY,
  bank_file_sent TINYINT(1) NOT NULL DEFAULT 0,
  bank_file_sent_at DATETIME NULL,
  bank_file_sent_by VARCHAR(100) NULL,
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
)`)
await step('payroll_snapshots_reason', async () => await hasCol('payroll_snapshots', 'reason'), "ALTER TABLE payroll_snapshots ADD COLUMN reason VARCHAR(300) NULL AFTER data")
// 3) salary_history: before-values + approver on every change row
await step('salary_history_prev_basic', async () => await hasCol('salary_history', 'prev_basic_salary'), "ALTER TABLE salary_history ADD COLUMN prev_basic_salary DECIMAL(12,2) NULL AFTER file_no")
await step('salary_history_prev_total', async () => await hasCol('salary_history', 'prev_total_salary'), "ALTER TABLE salary_history ADD COLUMN prev_total_salary DECIMAL(12,2) NULL AFTER prev_basic_salary")
await step('salary_history_approved_by', async () => await hasCol('salary_history', 'approved_by'), "ALTER TABLE salary_history ADD COLUMN approved_by VARCHAR(100) NOT NULL DEFAULT '' AFTER reason")
await step('office_notices', async () => (await c.query('SELECT 1 FROM information_schema.tables WHERE table_schema=? AND table_name=?', [db, 'office_notices']))[0].length > 0, `CREATE TABLE office_notices (
  id INT AUTO_INCREMENT PRIMARY KEY,
  kind VARCHAR(40) NOT NULL,
  title_ar VARCHAR(300) NOT NULL DEFAULT '',
  title_en VARCHAR(300) NOT NULL DEFAULT '',
  body_ar TEXT NULL,
  body_en TEXT NULL,
  link VARCHAR(200) NOT NULL DEFAULT '',
  file_no VARCHAR(20) NULL,
  read_at DATETIME NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  KEY ix_notices_created (created_at)
)`)
await step('permit_imports', async () => (await c.query('SELECT 1 FROM information_schema.tables WHERE table_schema=? AND table_name=?', [db, 'permit_imports']))[0].length > 0, `CREATE TABLE permit_imports (
  id INT AUTO_INCREMENT PRIMARY KEY,
  ref VARCHAR(190) NOT NULL,
  permit_no VARCHAR(40) NOT NULL DEFAULT '',
  status VARCHAR(20) NOT NULL DEFAULT '',
  file_no VARCHAR(20) NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  UNIQUE KEY uq_permit_ref (ref)
)`)
// One-time approved mappings may be supplied by the office host; do not put HR identifiers in source or logs.
if (env.JAP_EXISTING_PERMITS_JSON) {
  const entries = JSON.parse(env.JAP_EXISTING_PERMITS_JSON)
  if (!Array.isArray(entries) || entries.length > 100 || !entries.every(row => Array.isArray(row) && row.length === 3 && /^\d{10,30}$/.test(row[0]) && /^\d{1,20}$/.test(row[1]) && /^[A-Z0-9]{5,16}$/.test(row[2]))) throw new Error('Invalid existing permit mapping')
  const keys = new Set(entries.map(row => row[0]))
  if (keys.size !== entries.length) throw new Error('Duplicate existing permit mapping')
  await c.beginTransaction()
  try {
    for (const [app, fn, pp] of entries) {
      const [[employee]] = await c.execute('SELECT file_no FROM employees WHERE file_no=? AND UPPER(TRIM(passport_no))=? FOR UPDATE', [fn, pp])
      if (!employee) throw new Error('Existing permit mapping does not match exactly one employee file')
      const [[old]] = await c.execute('SELECT status,file_no FROM permit_imports WHERE ref=? FOR UPDATE', ['app-' + app])
      if (old?.status === 'created' && old.file_no !== fn) throw new Error('Existing permit mapping conflicts with a filed application')
      await c.execute("INSERT INTO permit_imports (ref,permit_no,status,file_no) VALUES (?,?,'created',?) ON DUPLICATE KEY UPDATE status='created',file_no=VALUES(file_no)", ['app-' + app, app, fn])
    }
    await c.commit()
  } catch (error) { await c.rollback(); throw error }
  console.log('Existing permit mappings validated:', entries.length)
}
await step('employee_mail_intake', async () => (await c.query('SELECT 1 FROM information_schema.tables WHERE table_schema=? AND table_name=?', [db, 'employee_mail_intake']))[0].length > 0, `CREATE TABLE IF NOT EXISTS employee_mail_intake (
id INT AUTO_INCREMENT PRIMARY KEY,
  source_key CHAR(64) NOT NULL,
  category VARCHAR(24) NOT NULL,
  status VARCHAR(20) NOT NULL,
  file_no VARCHAR(20) NULL,
  received_utc DATETIME NULL,
  attachment MEDIUMBLOB NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  UNIQUE KEY uq_employee_mail_source (source_key),
  KEY ix_employee_mail_file (file_no, category, received_utc, id)
)`)
await c.query(`CREATE TABLE IF NOT EXISTS office_gmail_oauth_state (
  state_hash CHAR(43) CHARACTER SET ascii COLLATE ascii_bin PRIMARY KEY,
  session_hash CHAR(43) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
  user_id INT NOT NULL,
  expires_at DATETIME NOT NULL,
  KEY ix_office_oauth_expiry (expires_at),
  KEY ix_office_oauth_session (session_hash)
)`)
await c.query(`CREATE TABLE IF NOT EXISTS office_gmail_grant (
  id TINYINT UNSIGNED PRIMARY KEY,
  purpose VARCHAR(10) NOT NULL DEFAULT 'read',
  encrypted_refresh_token TEXT NOT NULL,
  authorized_by INT NOT NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
)`)
await step('employees_last_travel_date', async () => hasCol('employees', 'last_travel_date'), `ALTER TABLE employees ADD COLUMN last_travel_date DATE NULL, ALGORITHM=INSTANT`)
await step('employees_last_return_date', async () => hasCol('employees', 'last_return_date'), `ALTER TABLE employees ADD COLUMN last_return_date DATE NULL, ALGORITHM=INSTANT`)
// Salary archive original files (additive new table only; safe to run repeatedly).
await step('payroll_archive_files', async () => (await c.query('SELECT 1 FROM information_schema.tables WHERE table_schema=? AND table_name=?', [db, 'payroll_archive_files']))[0].length > 0, `CREATE TABLE IF NOT EXISTS payroll_archive_files (
  id INT AUTO_INCREMENT PRIMARY KEY,
  month VARCHAR(7) NOT NULL,
  channel VARCHAR(20) NOT NULL DEFAULT '',
  status ENUM('final','superseded','support') NOT NULL DEFAULT 'final',
  filename VARCHAR(255) NOT NULL,
  mime VARCHAR(120) NOT NULL DEFAULT '',
  size INT NOT NULL DEFAULT 0,
  sha256 CHAR(64) NOT NULL,
  email_date VARCHAR(80) NOT NULL DEFAULT '',
  note VARCHAR(300) NOT NULL DEFAULT '',
  data MEDIUMBLOB NOT NULL,
  uploaded_by INT NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  UNIQUE KEY uq_paf_sha (sha256),
  INDEX idx_paf_month (month)
)`)

// Office-mail automation (direct office@japalace.com): intake, attachment
// quarantine/review and approval outbox. Additive named guarded steps only;
// tickets are parked, so no employee_tickets table here.
await step('office_gmail_grant_purpose', async () => hasCol('office_gmail_grant', 'purpose'),
  "ALTER TABLE office_gmail_grant ADD COLUMN purpose VARCHAR(10) NOT NULL DEFAULT 'read'")
for (const [t, ddl] of [
  ['office_mail_intake', `CREATE TABLE office_mail_intake (
    id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
    intake_key CHAR(64) NOT NULL,
    gmail_message_id VARCHAR(128) NOT NULL,
    gmail_thread_id VARCHAR(128) NULL,
    from_email VARCHAR(320) NOT NULL DEFAULT '',
    subject VARCHAR(500) NOT NULL DEFAULT '',
    received_at DATETIME NULL,
    dmarc_pass TINYINT(1) NOT NULL DEFAULT 0,
    status ENUM('seen','processing','done','review','ignored','failed') NOT NULL DEFAULT 'seen',
    ignore_reason VARCHAR(120) NULL,
    attempts INT NOT NULL DEFAULT 0,
    last_error VARCHAR(500) NULL,
    created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    PRIMARY KEY (id),
    UNIQUE KEY uq_intake_key (intake_key),
    KEY idx_intake_status (status, id)
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4`],
  ['office_mail_attachments', `CREATE TABLE office_mail_attachments (
    id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
    intake_id BIGINT UNSIGNED NOT NULL,
    attachment_key CHAR(64) NOT NULL,
    sha256 CHAR(64) NOT NULL,
    original_name VARCHAR(255) NOT NULL DEFAULT '',
    mime VARCHAR(80) NOT NULL DEFAULT '',
    size_bytes BIGINT UNSIGNED NOT NULL DEFAULT 0,
    storage_key VARCHAR(512) NULL,
    kind VARCHAR(40) NOT NULL DEFAULT 'unknown',
    destination ENUM('employee_file','payroll_archive','hr_documents','review') NOT NULL DEFAULT 'review',
    file_no VARCHAR(20) NULL,
    match_evidence VARCHAR(255) NULL,
    review_reason VARCHAR(120) NULL,
    status ENUM('quarantine','filed','review','duplicate','ignored','failed') NOT NULL DEFAULT 'quarantine',
    filed_table VARCHAR(40) NULL,
    filed_id BIGINT UNSIGNED NULL,
    resolved_by INT UNSIGNED NULL,
    resolved_at DATETIME NULL,
    created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    PRIMARY KEY (id),
    UNIQUE KEY uq_attachment_key (attachment_key),
    KEY idx_att_status (status, id),
    KEY idx_att_sha (sha256),
    KEY idx_att_emp (file_no, kind, status)
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4`],
  ['office_mail_outbox', `CREATE TABLE office_mail_outbox (
    id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
    status ENUM('draft','pending_approval','approved','sending','sent','failed','cancelled') NOT NULL DEFAULT 'draft',
    to_email VARCHAR(320) NOT NULL,
    subject VARCHAR(500) NOT NULL,
    body TEXT NOT NULL,
    attachment_name VARCHAR(255) NULL,
    prepared_by INT UNSIGNED NULL,
    approved_by INT UNSIGNED NULL,
    approved_at DATETIME NULL,
    sent_at DATETIME NULL,
    gmail_message_id VARCHAR(128) NULL,
    gmail_thread_id VARCHAR(128) NULL,
    last_error VARCHAR(500) NULL,
    idempotency_key CHAR(64) NOT NULL,
    created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    PRIMARY KEY (id),
    UNIQUE KEY uq_outbox_idem (idempotency_key),
    KEY idx_outbox_status (status, id)
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4`],
]) {
  await step(t, async () => (await c.query(
    'SELECT 1 FROM information_schema.tables WHERE table_schema=? AND table_name=?', [db, t]))[0].length > 0, ddl)
}

// Garage (الجراج, Abdullah 2026-12-16): Darb fleet copy, fines, wallet, weekly sync.
await step('garage_vehicles', async () => (await c.query('SELECT 1 FROM information_schema.tables WHERE table_schema=? AND table_name=?', [db, 'garage_vehicles']))[0].length > 0, `CREATE TABLE IF NOT EXISTS garage_vehicles (
  id INT AUTO_INCREMENT PRIMARY KEY,
  plate_code VARCHAR(10) NOT NULL DEFAULT '',
  plate_no VARCHAR(20) NOT NULL DEFAULT '',
  emirate VARCHAR(40) NOT NULL DEFAULT 'DUBAI',
  category VARCHAR(40) NOT NULL DEFAULT 'PRIVATE',
  make VARCHAR(80) NOT NULL DEFAULT '',
  model VARCHAR(80) NOT NULL DEFAULT '',
  year INT NULL,
  color VARCHAR(60) NOT NULL DEFAULT '',
  chassis VARCHAR(60) NOT NULL DEFAULT '',
  engine VARCHAR(60) NOT NULL DEFAULT '',
  mulkiya_expiry DATE NULL,
  insurance_expiry DATE NULL,
  insurer VARCHAR(200) NOT NULL DEFAULT '',
  policy_no VARCHAR(80) NOT NULL DEFAULT '',
  status VARCHAR(40) NOT NULL DEFAULT 'Registered',
  user_name VARCHAR(200) NOT NULL DEFAULT '',
  has_fuel TINYINT(1) NULL,
  mulkiya_mime VARCHAR(60) NULL,
  mulkiya_data MEDIUMBLOB NULL,
  mulkiya_name VARCHAR(255) NOT NULL DEFAULT '',
  mulkiya_back_mime VARCHAR(60) NULL,
  mulkiya_back_data MEDIUMBLOB NULL,
  mulkiya_back_name VARCHAR(255) NOT NULL DEFAULT '',
  source VARCHAR(40) NOT NULL DEFAULT 'darb',
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  UNIQUE KEY uq_gv_plate (emirate, plate_code, plate_no),
  INDEX idx_gv_make (make)
)`)
await step('garage_fines', async () => (await c.query('SELECT 1 FROM information_schema.tables WHERE table_schema=? AND table_name=?', [db, 'garage_fines']))[0].length > 0, `CREATE TABLE IF NOT EXISTS garage_fines (
  id INT AUTO_INCREMENT PRIMARY KEY,
  plate_code VARCHAR(10) NOT NULL DEFAULT '',
  plate_no VARCHAR(20) NOT NULL DEFAULT '',
  kind ENUM('mawaqif','darb') NOT NULL DEFAULT 'mawaqif',
  amount DECIMAL(12,2) NOT NULL DEFAULT 0,
  fine_date DATE NULL,
  ref VARCHAR(120) NOT NULL DEFAULT '',
  status ENUM('unpaid','paid') NOT NULL DEFAULT 'unpaid',
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  UNIQUE KEY uq_gf_ref (ref),
  INDEX idx_gf_plate (plate_code, plate_no)
)`)
await step('garage_state', async () => (await c.query('SELECT 1 FROM information_schema.tables WHERE table_schema=? AND table_name=?', [db, 'garage_state']))[0].length > 0, `CREATE TABLE IF NOT EXISTS garage_state (
  k VARCHAR(60) NOT NULL PRIMARY KEY,
  v VARCHAR(300) NOT NULL DEFAULT '',
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
)`)
for (const col of ['has_fuel TINYINT(1) NULL','mulkiya_back_mime VARCHAR(60) NULL','mulkiya_back_data MEDIUMBLOB NULL',"mulkiya_back_name VARCHAR(255) NOT NULL DEFAULT ''"])
  await step('garage_vehicles.' + col.split(' ')[0], async () => await hasCol('garage_vehicles', col.split(' ')[0]), 'ALTER TABLE garage_vehicles ADD COLUMN ' + col)
// One-time font restore (2026-12-16): demo set employment_free_ar/en to 10.5;
// return to approved 14.5 default. Same guarded step as server/plugins/font-restore.ts.
await c.query('CREATE TABLE IF NOT EXISTS migrate_marks (name VARCHAR(80) PRIMARY KEY, at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP)')
{
  const [m] = await c.query("SELECT 1 FROM migrate_marks WHERE name='font_restore_employment_free_20261216'")
  if (!m.length) {
    const [r] = await c.query("DELETE FROM type_styles WHERE type IN ('employment_free_ar','employment_free_en') AND font_size=10.5")
    await c.query("INSERT INTO migrate_marks (name) VALUES ('font_restore_employment_free_20261216')")
    done.push(`font_restore_employment_free (${r.affectedRows || 0} rows)`)
  }
}
console.log('migrate done:', done.length ? done.join(', ') : 'nothing to change')
await c.end()
function parseCsv(t){const out=[];let row=[],f='',q=false;for(let i=0;i<t.length;i++){const ch=t[i];if(q){if(ch=='"'){if(t[i+1]=='"'){f+='"';i++}else q=false}else f+=ch}else if(ch=='"')q=true;else if(ch==','){row.push(f);f=''}else if(ch=='\n'){row.push(f.replace(/\r$/,''));out.push(row);row=[];f=''}else f+=ch}if(f||row.length){row.push(f);out.push(row)}return out}
