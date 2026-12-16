// Salary archive original files (as received by office email), stored privately in the DB
// behind office/manager login. Additive only: this table is new, nothing existing is altered.
// The same guarded DDL lives in scripts/migrate.mjs (step 'payroll_archive_files') and
// db/schema.sql; ensurePayrollArchiveTable() runs it once per process so a deploy alone
// installs the archive storage even before migrate.mjs is run on the host.
export const PAYROLL_ARCHIVE_DDL = `CREATE TABLE IF NOT EXISTS payroll_archive_files (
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
)`
let ensured = false
export async function ensurePayrollArchiveTable() {
  if (ensured) return
  await db().query(PAYROLL_ARCHIVE_DDL)
  ensured = true
}
export const ARCHIVE_MIME: Record<string, string> = {
  xlsx: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  xls: 'application/vnd.ms-excel',
  docx: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  doc: 'application/msword',
  pdf: 'application/pdf',
}
