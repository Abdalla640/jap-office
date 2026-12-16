CREATE TABLE IF NOT EXISTS app_settings (
  k VARCHAR(60) NOT NULL PRIMARY KEY,
  v VARCHAR(300) NOT NULL,
  updated_by INT NULL,
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
);
CREATE TABLE IF NOT EXISTS users (
  id INT AUTO_INCREMENT PRIMARY KEY,
  username VARCHAR(60) NOT NULL UNIQUE,
  password_hash VARCHAR(100) NOT NULL,
  role ENUM('office','manager') NOT NULL,
  active TINYINT(1) NOT NULL DEFAULT 1,
  failed_logins INT NOT NULL DEFAULT 0,
  locked_until DATETIME NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE TABLE IF NOT EXISTS sessions (
  id CHAR(64) PRIMARY KEY,
  user_id INT NOT NULL,
  expires_at DATETIME NOT NULL,
  INDEX idx_sessions_exp (expires_at),
  FOREIGN KEY (user_id) REFERENCES users(id)
);
CREATE TABLE IF NOT EXISTS employees (
  file_no VARCHAR(20) PRIMARY KEY,
  name_en VARCHAR(200) NOT NULL,
  name_ar VARCHAR(200) NULL,
  nationality VARCHAR(80) NULL,
  gender CHAR(1) NULL,
  job_title VARCHAR(120) NULL,
  job_title_ar VARCHAR(120) NULL,
  work_place_ar VARCHAR(120) NOT NULL DEFAULT 'قصر جبل علي',
  work_place_en VARCHAR(120) NOT NULL DEFAULT 'Jebel Ali Palace',
  passport_no VARCHAR(40) NULL,
  passport_expiry DATE NULL,
  emirates_id_expiry DATE NULL,
  visa_expiry DATE NULL,
  date_of_birth DATE NULL,
  join_date DATE NULL,
  basic_salary DECIMAL(12,2) NULL,
  total_salary DECIMAL(12,2) NULL,
  residence_file_no VARCHAR(40) NULL,
  under_renewal TINYINT(1) NOT NULL DEFAULT 0,
  status ENUM('active','leave','ended') NOT NULL DEFAULT 'active',
  is_test TINYINT(1) NOT NULL DEFAULT 0,
  cancelled_on DATE NULL,
  emirates_id_no VARCHAR(40) NULL,
  notes TEXT NULL,
  passport_issue VARCHAR(20) NULL,
  visa_from VARCHAR(20) NULL,
  phone_dubai VARCHAR(40) NULL,
  phone_home VARCHAR(40) NULL,
  last_travel_date DATE NULL,
  last_return_date DATE NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE TABLE IF NOT EXISTS login_attempts (
  username VARCHAR(60) PRIMARY KEY,
  attempts INT NOT NULL DEFAULT 0,
  locked_until DATETIME NULL
);
CREATE TABLE IF NOT EXISTS letter_counters (
  series VARCHAR(3) NOT NULL DEFAULT 'OUT',
  year SMALLINT NOT NULL,
  last_no INT NOT NULL,
  PRIMARY KEY (series, year)
);

CREATE TABLE IF NOT EXISTS letters (
  id INT AUTO_INCREMENT PRIMARY KEY,
  ref_no VARCHAR(40) NULL UNIQUE,
  year SMALLINT NOT NULL,
  serial INT NULL,
  series VARCHAR(4) NULL,
  type VARCHAR(40) NOT NULL,
  lang ENUM('ar','en','both') NOT NULL,
  employee_file_no VARCHAR(20) NULL,
  employee_name VARCHAR(200) NULL,
  addressee VARCHAR(20) NULL,
  addressee_other VARCHAR(200) NULL,
  body_html MEDIUMTEXT NOT NULL,
  body_dir ENUM('rtl','ltr') NOT NULL DEFAULT 'ltr',
  edited_manually TINYINT(1) NOT NULL DEFAULT 0,
  detail JSON NULL,
  lh_top MEDIUMTEXT NULL,
  lh_foot MEDIUMTEXT NULL,
  status ENUM('draft','issued','voided') NOT NULL DEFAULT 'draft',
  created_by INT NOT NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  issued_at DATETIME NULL,
  voided_at DATETIME NULL,
  void_reason VARCHAR(200) NULL,
  voided_by VARCHAR(100) NULL,
  approval VARCHAR(12) NULL,
  UNIQUE KEY uq_series_year_serial (series, year, serial),
  INDEX idx_letters_emp (employee_file_no),
  INDEX idx_letters_status (status)
);
CREATE TABLE IF NOT EXISTS audit_log (
  id BIGINT AUTO_INCREMENT PRIMARY KEY,
  at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  user_id INT NULL,
  action VARCHAR(60) NOT NULL,
  entity VARCHAR(40) NOT NULL,
  entity_id VARCHAR(60) NULL,
  detail TEXT NULL
);

CREATE TABLE IF NOT EXISTS type_styles (
  type VARCHAR(40) NOT NULL PRIMARY KEY,
  font_size DECIMAL(4,1) NULL,
  font_family VARCHAR(60) NULL,
  updated_by INT NULL,
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
);
CREATE TABLE IF NOT EXISTS letter_templates (
  id INT AUTO_INCREMENT PRIMARY KEY,
  name VARCHAR(120) NOT NULL,
  type VARCHAR(20) NOT NULL,
  body_html MEDIUMTEXT NOT NULL,
  body_dir ENUM('rtl','ltr') NOT NULL DEFAULT 'ltr',
  created_by INT NOT NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE TABLE IF NOT EXISTS saved_addressees (
  id INT AUTO_INCREMENT PRIMARY KEY,
  name_en VARCHAR(160) NOT NULL,
  name_ar VARCHAR(160) NOT NULL,
  created_by INT NOT NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE TABLE IF NOT EXISTS undo_log (
  id INT AUTO_INCREMENT PRIMARY KEY,
  user_id INT NULL,
  action VARCHAR(40) NOT NULL,
  entity_id VARCHAR(60) NULL,
  label VARCHAR(200) NULL,
  before_json MEDIUMTEXT NOT NULL,
  undone TINYINT NOT NULL DEFAULT 0,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE TABLE IF NOT EXISTS request_events (
  id INT AUTO_INCREMENT PRIMARY KEY,
  letter_id INT NOT NULL,
  action VARCHAR(20) NOT NULL,
  user_id INT NULL,
  reason VARCHAR(300) NULL,
  at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  INDEX idx_re_letter (letter_id)
);
CREATE TABLE IF NOT EXISTS letterhead_images (
  kind VARCHAR(8) NOT NULL PRIMARY KEY,
  mime VARCHAR(20) NOT NULL,
  data MEDIUMBLOB NOT NULL,
  updated_by INT NULL,
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
);
CREATE TABLE IF NOT EXISTS employee_documents (
  id INT AUTO_INCREMENT PRIMARY KEY,
  file_no VARCHAR(20) NOT NULL,
  kind VARCHAR(20) NOT NULL,
  mime VARCHAR(20) NOT NULL,
  data MEDIUMBLOB NOT NULL,
  page_no INT NOT NULL DEFAULT 1,
  storage VARCHAR(8) NOT NULL DEFAULT 'db',
  b2_key VARCHAR(512) NULL,
  uploaded_by INT NULL,
  batch VARCHAR(20) NULL,
  deleted_at DATETIME NULL,
  live_uq VARCHAR(64) GENERATED ALWAYS AS (IF(deleted_at IS NULL, CONCAT(file_no,'|',kind,'|',page_no), NULL)) VIRTUAL,
  deleted_by INT NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  KEY uq_file_kind_page (file_no, kind, page_no, deleted_at),
  UNIQUE KEY uq_live_doc (live_uq)
);
CREATE TABLE IF NOT EXISTS payroll_current (
  id INT AUTO_INCREMENT PRIMARY KEY,
  month VARCHAR(7) NOT NULL,
  employee_id VARCHAR(20) NOT NULL,
  channel ENUM('bank','prepay','cash') NOT NULL DEFAULT 'bank',
  amount DECIMAL(12,2) NOT NULL DEFAULT 0,
  days VARCHAR(10) NOT NULL DEFAULT '',
  remark VARCHAR(300) NOT NULL DEFAULT '',
  status ENUM('draft','locked') NOT NULL DEFAULT 'draft',
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  UNIQUE KEY uq_month_emp (month, employee_id)
);
CREATE TABLE IF NOT EXISTS payroll_sources (
  source_key VARCHAR(60) PRIMARY KEY,
  month VARCHAR(7) NOT NULL,
  edition VARCHAR(10) NOT NULL DEFAULT '',
  channel VARCHAR(20) NOT NULL DEFAULT '',
  entity VARCHAR(60) NOT NULL DEFAULT '',
  original_name VARCHAR(200) NOT NULL DEFAULT '',
  source_url VARCHAR(400) NOT NULL DEFAULT '',
  source_sheet VARCHAR(200) NOT NULL DEFAULT '',
  rows_count INT NOT NULL DEFAULT 0,
  received VARCHAR(60) NOT NULL DEFAULT '',
  review VARCHAR(200) NOT NULL DEFAULT '',
  INDEX (month)
);
CREATE TABLE IF NOT EXISTS payroll_rows (
  id INT AUTO_INCREMENT PRIMARY KEY,
  source_key VARCHAR(60) NOT NULL,
  source_row INT NOT NULL DEFAULT 0,
  employee_id VARCHAR(20) NOT NULL DEFAULT '',
  name VARCHAR(200) NOT NULL DEFAULT '',
  name_ar VARCHAR(200) NOT NULL DEFAULT '',
  amount DECIMAL(12,2) NULL,
  remark VARCHAR(300) NOT NULL DEFAULT '',
  INDEX (source_key)
);
CREATE TABLE IF NOT EXISTS payroll_archive_files (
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
);
CREATE TABLE IF NOT EXISTS leave_records (
  id INT AUTO_INCREMENT PRIMARY KEY,
  letter_id INT NOT NULL UNIQUE,
  employee_file_no VARCHAR(20) NOT NULL,
  ltype VARCHAR(12) NOT NULL,
  start_date DATE NOT NULL,
  end_date DATE NOT NULL,
  exception_reason VARCHAR(300) NULL,
  INDEX idx_leave_emp (employee_file_no)
);
CREATE TABLE IF NOT EXISTS employee_bank (
  file_no VARCHAR(20) PRIMARY KEY,
  iban VARCHAR(40) NULL,
  swift VARCHAR(20) NULL,
  payroll_card VARCHAR(40) NULL,
  source_month VARCHAR(20) NULL,
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
);
CREATE TABLE IF NOT EXISTS insurance_members (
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
);
CREATE TABLE IF NOT EXISTS budget_months (
  month VARCHAR(7) PRIMARY KEY,
  planned DECIMAL(12,2) NOT NULL DEFAULT 0,
  note VARCHAR(200) NOT NULL DEFAULT ''
);
CREATE TABLE IF NOT EXISTS backup_emails (
  id INT AUTO_INCREMENT PRIMARY KEY,
  to_email VARCHAR(200) NOT NULL DEFAULT '',
  subject VARCHAR(300) NOT NULL DEFAULT '',
  status VARCHAR(20) NOT NULL DEFAULT '',
  error VARCHAR(400) NOT NULL DEFAULT '',
  sent_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE TABLE IF NOT EXISTS hr_documents (
  id INT AUTO_INCREMENT PRIMARY KEY,
  kind VARCHAR(40) NOT NULL DEFAULT 'email',
  to_email VARCHAR(200) NOT NULL DEFAULT '',
  subject VARCHAR(300) NOT NULL DEFAULT '',
  body MEDIUMTEXT NULL,
  attachment_name VARCHAR(300) NOT NULL DEFAULT '',
  attachment_content MEDIUMTEXT NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE TABLE IF NOT EXISTS payroll_snapshots (
  month VARCHAR(7) NOT NULL PRIMARY KEY,
  data MEDIUMTEXT NOT NULL,
  reason VARCHAR(300) NULL,
  created_by INT NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE TABLE IF NOT EXISTS payroll_month_state (
  month VARCHAR(7) NOT NULL PRIMARY KEY,
  bank_file_sent TINYINT(1) NOT NULL DEFAULT 0,
  bank_file_sent_at DATETIME NULL,
  bank_file_sent_by VARCHAR(100) NULL,
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
);
CREATE TABLE IF NOT EXISTS salary_history (
  id INT AUTO_INCREMENT PRIMARY KEY,
  file_no VARCHAR(20) NOT NULL,
  prev_basic_salary DECIMAL(12,2) NULL,
  prev_total_salary DECIMAL(12,2) NULL,
  basic_salary DECIMAL(12,2) NULL,
  total_salary DECIMAL(12,2) NULL,
  effective_from DATE NOT NULL,
  reason VARCHAR(300) NOT NULL DEFAULT '',
  approved_by VARCHAR(100) NOT NULL DEFAULT '',
  created_by INT NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  INDEX idx_sh_emp (file_no)
);

CREATE TABLE IF NOT EXISTS user_table_prefs (
  user_id INT NOT NULL,
  table_key VARCHAR(40) NOT NULL,
  prefs TEXT NOT NULL,
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (user_id, table_key)
);
CREATE TABLE IF NOT EXISTS employee_emails (
  id INT AUTO_INCREMENT PRIMARY KEY,
  file_no VARCHAR(20) NOT NULL,
  at DATETIME NULL,
  to_addr VARCHAR(200) NOT NULL DEFAULT '',
  subject VARCHAR(300) NOT NULL DEFAULT '',
  body MEDIUMTEXT NULL,
  ref VARCHAR(120) NOT NULL DEFAULT '',
  status VARCHAR(40) NOT NULL DEFAULT '',
  INDEX idx_ee (file_no)
);
CREATE TABLE IF NOT EXISTS office_notices (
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
);
CREATE TABLE IF NOT EXISTS permit_imports (
  id INT AUTO_INCREMENT PRIMARY KEY,
  ref VARCHAR(190) NOT NULL,
  permit_no VARCHAR(40) NOT NULL DEFAULT '',
  status VARCHAR(20) NOT NULL DEFAULT '',
  file_no VARCHAR(20) NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  UNIQUE KEY uq_permit_ref (ref)
);

CREATE TABLE IF NOT EXISTS employee_mail_intake (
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
);

CREATE TABLE IF NOT EXISTS office_gmail_oauth_state (
  state_hash CHAR(43) CHARACTER SET ascii COLLATE ascii_bin PRIMARY KEY,
  session_hash CHAR(43) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
  user_id INT NOT NULL,
  expires_at DATETIME NOT NULL,
  KEY ix_office_oauth_expiry (expires_at),
  KEY ix_office_oauth_session (session_hash)
);
CREATE TABLE IF NOT EXISTS office_gmail_grant (
  id TINYINT UNSIGNED PRIMARY KEY,
  encrypted_refresh_token TEXT NOT NULL,
  authorized_by INT NOT NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
);
