// Garage storage (الجراج, Abdullah 2026-12-16): Darb fleet copy inside the site —
// vehicles with a full data copy + mulkiya copy + user name, Mawaqif/Darb fines,
// Darb wallet balance and the weekly-sync state. Additive tables only; the same
// guarded DDL lives in scripts/migrate.mjs, and ensureGarageTables() runs it once
// per process so a deploy alone installs the section.
export const GARAGE_DDL = [
  `CREATE TABLE IF NOT EXISTS garage_vehicles (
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
  vehicle_type VARCHAR(20) NOT NULL DEFAULT 'car',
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
)`,
  `CREATE TABLE IF NOT EXISTS garage_fines (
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
)`,
  `CREATE TABLE IF NOT EXISTS garage_state (
  k VARCHAR(60) NOT NULL PRIMARY KEY,
  v VARCHAR(300) NOT NULL DEFAULT '',
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
)`,
]
let ensured = false
export async function ensureGarageTables() {
  if (ensured) return
  for (const q of GARAGE_DDL) await db().query(q)
  for (const col of ["vehicle_type VARCHAR(20) NOT NULL DEFAULT 'car'", 'has_fuel TINYINT(1) NULL', 'mulkiya_back_mime VARCHAR(60) NULL', 'mulkiya_back_data MEDIUMBLOB NULL', "mulkiya_back_name VARCHAR(255) NOT NULL DEFAULT ''"]) {
    const [r] = await db().query(
      'SELECT 1 FROM information_schema.columns WHERE table_schema=DATABASE() AND table_name=? AND column_name=?',
      ['garage_vehicles', col.split(' ')[0]]) as any
    if (!r.length) await db().query('ALTER TABLE garage_vehicles ADD COLUMN ' + col)
  }
  await db().query("UPDATE garage_vehicles SET vehicle_type='boat_trailer' WHERE vehicle_type<>'boat_trailer' AND (plate_code LIKE '%مقطورة%' OR chassis LIKE '%TRAILER%')")
  ensured = true
}
export async function garageState(): Promise<Record<string, string>> {
  const [rows] = await db().query('SELECT k, v FROM garage_state') as any
  return Object.fromEntries(rows.map((r: any) => [r.k, r.v]))
}
export async function setGarageState(conn: any, k: string, v: string) {
  await conn.execute(
    'INSERT INTO garage_state (k, v) VALUES (?,?) ON DUPLICATE KEY UPDATE v=VALUES(v)', [k, v])
}
