// Weekly Darb sync landing point (office only): the automation signs in to Darb
// (OTP from the office mailbox), reads every vehicle/fine/wallet value and posts
// the full copy here. Upsert by plate / fine ref; nothing is ever deleted, and
// a vehicle's user_name and mulkiya copy (office-kept) are never overwritten.
// New unregistered vehicles are registered in Darb from the wallet by the
// automation (Abdullah authorised); fines payment is NOT done here — Darb wallet payment only, on Abdullah's order only.
const S = (v: any, n: number) => String(v ?? '').trim().slice(0, n)
const D = (v: any) => (/^\d{4}-\d{2}-\d{2}$/.test(String(v ?? '').slice(0, 10)) ? String(v).slice(0, 10) : null)
export default defineEventHandler(async (event) => {
  const u = await requireUser(event, 'office')
  await ensureGarageTables()
  const b: any = await readBody(event)
  const vehicles = Array.isArray(b?.vehicles) ? b.vehicles.slice(0, 1000) : []
  const fines = Array.isArray(b?.fines) ? b.fines.slice(0, 2000) : []
  const conn = await db().getConnection()
  try {
    await conn.beginTransaction()
    let nv = 0, nf = 0
    for (const v of vehicles) {
      if (!S(v.plate_no, 20)) continue
      await conn.execute(
        `INSERT INTO garage_vehicles (plate_code,plate_no,emirate,category,make,model,year,color,chassis,engine,
           mulkiya_expiry,insurance_expiry,insurer,policy_no,status,vehicle_type,source)
         VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,'darb')
         ON DUPLICATE KEY UPDATE category=VALUES(category),make=VALUES(make),model=VALUES(model),year=VALUES(year),
           color=VALUES(color),chassis=VALUES(chassis),engine=VALUES(engine),mulkiya_expiry=VALUES(mulkiya_expiry),
           insurance_expiry=VALUES(insurance_expiry),insurer=VALUES(insurer),policy_no=VALUES(policy_no),status=VALUES(status),vehicle_type=VALUES(vehicle_type)`,
        [S(v.plate_code, 10).toUpperCase(), S(v.plate_no, 20), S(v.emirate, 40) || 'DUBAI', S(v.category, 40) || 'PRIVATE',
         S(v.make, 80), S(v.model, 80), Number(v.year) || null, S(v.color, 60), S(v.chassis, 60), S(v.engine, 60),
         D(v.mulkiya_expiry), D(v.insurance_expiry), S(v.insurer, 200), S(v.policy_no, 80), S(v.status, 40) || 'Registered',
         (v.vehicle_type === 'boat_trailer' || String(v.plate_code).includes('مقطورة') || String(v.chassis).toUpperCase().includes('TRAILER')) ? 'boat_trailer' : 'car'])
      nv++
    }
    for (const f of fines) {
      const ref = S(f.ref, 120) || `${S(f.plate_code, 10)}${S(f.plate_no, 20)}-${f.kind}-${f.amount}-${D(f.fine_date) || ''}`
      await conn.execute(
        `INSERT INTO garage_fines (plate_code,plate_no,kind,amount,fine_date,ref,status) VALUES (?,?,?,?,?,?,?)
         ON DUPLICATE KEY UPDATE amount=VALUES(amount),status=VALUES(status),fine_date=VALUES(fine_date)`,
        [S(f.plate_code, 10).toUpperCase(), S(f.plate_no, 20), f.kind === 'darb' ? 'darb' : 'mawaqif',
         Number(f.amount) || 0, D(f.fine_date), ref, f.status === 'paid' ? 'paid' : 'unpaid'])
      nf++
    }
    if (b?.wallet_balance !== undefined && b.wallet_balance !== null && b.wallet_balance !== '')
      await setGarageState(conn, 'wallet_balance', String(Number(b.wallet_balance) || 0))
    await setGarageState(conn, 'last_sync_at', new Date().toLocaleString('sv-SE', { timeZone: 'Asia/Dubai' }))
    await setGarageState(conn, 'last_sync_status', S(b?.status, 200) || 'ok')
    const unpaid = fines.filter((f: any) => f.status !== 'paid')
    const total = unpaid.reduce((a: number, f: any) => a + (Number(f.amount) || 0), 0)
    await audit(conn, u.id, 'garage_sync', 'garage', null,
      `${nv} vehicles, ${nf} fines, unpaid ${total} AED${b?.wallet_balance != null ? `, wallet ${b.wallet_balance} AED` : ''}`)
    await conn.commit()
    return { ok: true, vehicles: nv, fines: nf }
  } catch (e) { await conn.rollback(); throw e } finally { conn.release() }
})
