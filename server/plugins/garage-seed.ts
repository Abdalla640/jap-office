// One-time garage import (Abdullah 2026-12-16, explicit approval): the Darb
// copy captured that day — 235 vehicles including 4 boat trailers
// (مقطورات القوارب), 12 Mawaqif fines totalling 1,800 AED, wallet 11,662 AED.
// Guarded by a migrate_marks marker AND by an empty garage, so it runs once
// and never overwrites a later weekly sync. Audit garage_sync notifies office.
// No payment. Weekly refresh thereafter: office-browser Darb sign-in (OTP from
// office mailbox) -> POST /api/garage/import; a new unregistered vehicle is
// registered in Darb from the wallet automatically (Abdullah authorised);
// fines are paid from the wallet only, on his order only.
import { gunzipSync } from 'node:zlib'
import { GARAGE_SEED_GZ } from '../utils/garageSeedData'
const S = (v: any, n: number) => String(v ?? '').trim().slice(0, n)
const D = (v: any) => (/^\d{4}-\d{2}-\d{2}$/.test(String(v ?? '').slice(0, 10)) ? String(v).slice(0, 10) : null)
export default defineNitroPlugin(() => {
  if (process.env.JAP_DEV) return
  setTimeout(async () => {
    try {
      await ensureGarageTables()
      const conn = await db().getConnection()
      try {
        await conn.query('CREATE TABLE IF NOT EXISTS migrate_marks (name VARCHAR(80) PRIMARY KEY, at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP)')
        const [m] = await conn.query("SELECT 1 FROM migrate_marks WHERE name='garage_seed_20261216'") as any
        if (m.length) return
        const [[c]] = await conn.query('SELECT COUNT(*) n FROM garage_vehicles') as any
        if (Number(c.n) > 0) { // already synced — never overwrite
          await conn.execute("INSERT IGNORE INTO migrate_marks (name) VALUES ('garage_seed_20261216')")
          return
        }
        const b = JSON.parse(gunzipSync(Buffer.from(GARAGE_SEED_GZ, 'base64')).toString())
        await conn.beginTransaction()
        let nv = 0, nf = 0, nt = 0
        for (const v of b.vehicles) {
          if (!S(v.plate_no, 20)) continue
          const trailer = String(v.plate_code).includes('مقطورة') || String(v.chassis).toUpperCase().includes('TRAILER')
          if (trailer) nt++
          await conn.execute(
            `INSERT INTO garage_vehicles (plate_code,plate_no,emirate,category,make,model,year,color,chassis,engine,
               mulkiya_expiry,insurance_expiry,insurer,policy_no,status,vehicle_type,source)
             VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,'darb')
             ON DUPLICATE KEY UPDATE vehicle_type=VALUES(vehicle_type)`,
            [S(v.plate_code, 10), S(v.plate_no, 20), S(v.emirate, 40) || 'DUBAI', S(v.category, 40) || 'PRIVATE',
             S(v.make, 80), S(v.model, 80), Number(v.year) || null, S(v.color, 60), S(v.chassis, 60), S(v.engine, 60),
             D(v.mulkiya_expiry), D(v.insurance_expiry), S(v.insurer, 200), S(v.policy_no, 80),
             S(v.status, 40) || 'Registered', trailer ? 'boat_trailer' : 'car'])
          nv++
        }
        for (const f of b.fines) {
          await conn.execute(
            `INSERT INTO garage_fines (plate_code,plate_no,kind,amount,fine_date,ref,status) VALUES (?,?,?,?,?,?,?)
             ON DUPLICATE KEY UPDATE amount=VALUES(amount),status=VALUES(status),fine_date=VALUES(fine_date)`,
            [S(f.plate_code, 10), S(f.plate_no, 20), f.kind === 'darb' ? 'darb' : 'mawaqif',
             Number(f.amount) || 0, D(f.fine_date), S(f.ref, 120), f.status === 'paid' ? 'paid' : 'unpaid'])
          nf++
        }
        await setGarageState(conn, 'wallet_balance', String(Number(b.wallet_balance) || 0))
        await setGarageState(conn, 'last_sync_at', new Date().toLocaleString('sv-SE', { timeZone: 'Asia/Dubai' }))
        await setGarageState(conn, 'last_sync_status', S(b.status, 200) || 'ok')
        await conn.execute("INSERT INTO migrate_marks (name) VALUES ('garage_seed_20261216')")
        const total = b.fines.filter((f: any) => f.status !== 'paid')
          .reduce((a: number, f: any) => a + (Number(f.amount) || 0), 0)
        await audit(conn, null, 'garage_sync', 'garage', null,
          `${nv} vehicles (${nt} boat trailers), ${nf} fines, unpaid ${total} AED, wallet ${b.wallet_balance} AED`)
        await conn.commit()
      } catch { try { await conn.rollback() } catch {} } finally { conn.release() }
    } catch {}
  }, 25 * 1000)
})
