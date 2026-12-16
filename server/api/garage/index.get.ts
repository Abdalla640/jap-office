// Garage register: every vehicle with its full data copy, its fines, the Darb
// wallet balance and the last weekly-sync stamp. Login required (office/manager).
export default defineEventHandler(async (event) => {
  await requireUser(event)
  await ensureGarageTables()
  const [vehicles] = await db().query(
    `SELECT id, plate_code, plate_no, emirate, category, make, model, year, color, chassis, engine,
            DATE_FORMAT(mulkiya_expiry,'%Y-%m-%d') mulkiya_expiry,
            DATE_FORMAT(insurance_expiry,'%Y-%m-%d') insurance_expiry,
            insurer, policy_no, status, vehicle_type, user_name, has_fuel, mulkiya_mime, mulkiya_name, mulkiya_back_mime, mulkiya_back_name, source,
            DATE_FORMAT(updated_at,'%Y-%m-%d %H:%i') updated_at
     FROM garage_vehicles ORDER BY LENGTH(plate_no), plate_no, plate_code`) as any
  const [fines] = await db().query(
    `SELECT id, plate_code, plate_no, kind, amount, DATE_FORMAT(fine_date,'%Y-%m-%d') fine_date, ref, status
     FROM garage_fines ORDER BY fine_date DESC, id DESC`) as any
  const state = await garageState()
  return {
    vehicles, fines,
    wallet_balance: state.wallet_balance ? Number(state.wallet_balance) : null,
    last_sync_at: state.last_sync_at || null,
    last_sync_status: state.last_sync_status || '',
  }
})
