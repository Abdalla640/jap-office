export default defineEventHandler(async (event) => {
  await requireUser(event)
  const min = "LEAST(IFNULL(passport_expiry,'9999-12-31'),IFNULL(emirates_id_expiry,'9999-12-31'),IFNULL(visa_expiry,'9999-12-31'))"
  const q = async (sql: string) => ((await db().query(sql)) as any)[0][0].c as number
  const w = (a: number, b: number) => `SELECT COUNT(*) c FROM employees WHERE status<>'ended' AND is_test=0 AND ${min} BETWEEN DATE_ADD(CURDATE(), INTERVAL ${a} DAY) AND DATE_ADD(CURDATE(), INTERVAL ${b} DAY)`
  const [pending] = await db().query(`SELECT id,type,employee_file_no,employee_name,approval,created_at FROM letters WHERE status='draft' AND approval IN ('submitted','returned') ORDER BY approval='returned', created_at DESC LIMIT 50`) as any
  const [radar] = await db().query(`SELECT file_no,name_en,name_ar,'passport' kind,passport_expiry d,DATEDIFF(passport_expiry,CURDATE()) n FROM employees WHERE status<>'ended' AND is_test=0 AND passport_expiry BETWEEN CURDATE() AND DATE_ADD(CURDATE(), INTERVAL 30 DAY)
    UNION ALL SELECT file_no,name_en,name_ar,'eid',emirates_id_expiry,DATEDIFF(emirates_id_expiry,CURDATE()) FROM employees WHERE status<>'ended' AND is_test=0 AND emirates_id_expiry BETWEEN CURDATE() AND DATE_ADD(CURDATE(), INTERVAL 30 DAY)
    UNION ALL SELECT file_no,name_en,name_ar,'visa',visa_expiry,DATEDIFF(visa_expiry,CURDATE()) FROM employees WHERE status<>'ended' AND is_test=0 AND visa_expiry BETWEEN CURDATE() AND DATE_ADD(CURDATE(), INTERVAL 30 DAY) ORDER BY n LIMIT 50`) as any
  return {
    employees: await q("SELECT COUNT(*) c FROM employees WHERE status<>'ended' AND is_test=0"),
    onLeave: await q("SELECT COUNT(*) c FROM employees WHERE status='leave' AND is_test=0"),
    expired: await q(`SELECT COUNT(*) c FROM employees WHERE status<>'ended' AND is_test=0 AND ((passport_expiry IS NOT NULL AND passport_expiry<CURDATE()) OR (under_renewal=0 AND ((emirates_id_expiry IS NOT NULL AND emirates_id_expiry<CURDATE()) OR (visa_expiry IS NOT NULL AND visa_expiry<CURDATE()))))`),
    expiring30: await q(w(0, 30)), expiring60: await q(w(0, 60)), expiring90: await q(w(0, 90)),
    pending: (pending as any[]).map((l: any) => ({ id: l.id, type: l.type, employee_file_no: l.employee_file_no, employee_name: l.employee_name, approval: l.approval, created_at: String(l.created_at) })),
    radar
  }
})
