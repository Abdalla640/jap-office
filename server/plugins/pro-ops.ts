
import { createCipheriv, randomBytes, createHash } from 'node:crypto'
import { mkdir, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
// Professional ops: schema, expiry alerts, insurance/payroll/bank follow-up,
// monthly report notice, encrypted backup prepared locally (no email leaves).
async function ensure(){
 const d=db()
 try{await d.query("ALTER TABLE users ADD COLUMN permissions TEXT NULL")}catch{}
 await d.query(`CREATE TABLE IF NOT EXISTS login_log(id BIGINT AUTO_INCREMENT PRIMARY KEY,user_id INT NULL,username VARCHAR(80),success TINYINT,ip VARCHAR(80),user_agent VARCHAR(300),created_at DATETIME DEFAULT CURRENT_TIMESTAMP,INDEX(created_at))`)
 await d.query(`CREATE TABLE IF NOT EXISTS ops_alerts(k VARCHAR(190) PRIMARY KEY,created_at DATETIME DEFAULT CURRENT_TIMESTAMP)`)
 await d.query(`CREATE TABLE IF NOT EXISTS monthly_reports(month VARCHAR(7) PRIMARY KEY,summary JSON,created_at DATETIME DEFAULT CURRENT_TIMESTAMP)`)
}
async function alert(k:string,ar:string,en:string,link:string){
 const [r]=await db().execute('INSERT IGNORE INTO ops_alerts(k) VALUES(?)',[k]) as any
 if(r.affectedRows)await db().execute('INSERT INTO office_notices(kind,title_ar,title_en,body_ar,body_en,link,file_no) VALUES(?,?,?,?,?,?,NULL)',['ops_alert',ar,en,'','',link])
}
async function tick(){
 try{
  await ensure()
  const today=new Date().toLocaleDateString('en-CA',{timeZone:'Asia/Dubai'})
  // expiry buckets 90/60/30/7/expired, employees + vehicles
  const [emps]=await db().query(`SELECT file_no,name_ar,name_en,passport_expiry,visa_expiry,emirates_id_expiry FROM employees WHERE status<>'ended' AND is_test=0`) as any
  for(const e of emps)for(const [f,label] of [['passport_expiry','جواز'],['visa_expiry','إقامة'],['emirates_id_expiry','هوية']] as any){
   if(!e[f])continue;const days=Math.ceil((Date.parse(e[f])-Date.parse(today))/86400000)
   const bucket=days<0?'expired':days<=7?7:days<=30?30:days<=60?60:days<=90?90:null
   if(bucket)await alert(`exp:${e.file_no}:${f}:${e[f]}:${bucket}`,`تنبيه انتهاء ${label}: ${e.name_ar||e.name_en} (${e.file_no}) ${days<0?'منتهي':'بعد '+days+' يوم'}`,`Expiry alert ${e.file_no}: ${days} days`,'/employees/'+e.file_no)
  }
  try{const [vs]=await db().query(`SELECT id,plate_code,plate_no,mulkiya_expiry,insurance_expiry FROM garage_vehicles`) as any
  for(const v of vs)for(const f of ['mulkiya_expiry','insurance_expiry']){if(!v[f])continue;const days=Math.ceil((Date.parse(String(v[f]).slice(0,10))-Date.parse(today))/86400000);const bucket=days<0?'expired':days<=7?7:days<=30?30:days<=60?60:days<=90?90:null
   if(bucket)await alert(`vexp:${v.id}:${f}:${String(v[f]).slice(0,10)}:${bucket}`,`تنبيه انتهاء مركبة ${v.plate_code} ${v.plate_no}: ${days<0?'منتهي':'بعد '+days+' يوم'}`,`Vehicle expiry ${v.plate_code} ${v.plate_no}: ${days} days`,'/garage')}}catch{}
  // follow-up weekly buckets
  const week=today.slice(0,7)+'-w'+Math.ceil(Number(today.slice(8))/7)
  try{const [[noIns]]=await db().query(`SELECT COUNT(*) n FROM employees e WHERE status<>'ended' AND is_test=0 AND NOT EXISTS(SELECT 1 FROM insurance_members i WHERE i.file_no=e.file_no)`) as any
   if(noIns.n)await alert('noins:'+week,`متابعة تأمين: ${noIns.n} موظف بلا تأمين`,`Insurance follow-up: ${noIns.n} without insurance`,'/insurance')}catch{}
  try{const [[noBank]]=await db().query(`SELECT COUNT(*) n FROM employees e LEFT JOIN employee_bank b ON b.file_no=e.file_no WHERE status<>'ended' AND is_test=0 AND COALESCE(b.iban,'')='' AND COALESCE(b.payroll_card,'')=''`) as any
   if(noBank.n)await alert('nobank:'+week,`متابعة بنك: ${noBank.n} موظف بلا حساب/بطاقة (كاش)`,`Bank follow-up: ${noBank.n} cash`,'/payroll')}catch{}
  try{const [[draft]]=await db().query(`SELECT COUNT(DISTINCT month) n FROM payroll_current WHERE status='draft'`) as any
   if(draft.n)await alert('paydraft:'+week,`متابعة رواتب: ${draft.n} شهر مسودة غير مقفل`,`Payroll follow-up: ${draft.n} draft month(s)`,'/payroll')}catch{}
  // monthly report for previous month, once
  const d=new Date(today+'T00:00:00Z');d.setUTCDate(1);d.setUTCMonth(d.getUTCMonth()-1);const month=d.toISOString().slice(0,7)
  const [[exists]]=await db().query('SELECT month FROM monthly_reports WHERE month=?',[month]) as any
  if(!exists){
   const q=async(sql:string,args:any[]=[])=>{try{const [[r]]=await db().query(sql,args) as any;return r}catch{return{}}}
   const summary={month,employees:(await q(`SELECT COUNT(*) n FROM employees WHERE status<>'ended' AND is_test=0`)).n||0,
    letters:(await q(`SELECT COUNT(*) n FROM letters WHERE DATE_FORMAT(issued_at,'%Y-%m')=?`,[month])).n||0,
    payroll:(await q(`SELECT COALESCE(SUM(amount),0) total,COUNT(*) n FROM payroll_current WHERE month=?`,[month])),
    vehicles:(await q(`SELECT COUNT(*) n FROM garage_vehicles`)).n||0,
    fines:(await q(`SELECT COUNT(*) n,COALESCE(SUM(amount),0) total FROM garage_fines WHERE status='unpaid'`))}
   await db().execute('INSERT IGNORE INTO monthly_reports(month,summary) VALUES(?,?)',[month,JSON.stringify(summary)])
   await alert('monthly:'+month,`التقرير الشهري ${month} جاهز للطباعة PDF`,`Monthly report ${month} ready`,'/reports/monthly?month='+month)
   // encrypted backup prepared in private dir only; key from host env, never emailed
   const dir=process.env.JAP_PRIVATE_FILES_DIR, key=process.env.JAP_BACKUP_ENCRYPTION_KEY
   if(dir&&key){const iv=randomBytes(12),k=createHash('sha256').update(key).digest(),c=createCipheriv('aes-256-gcm',k,iv)
    const enc=Buffer.concat([c.update(JSON.stringify(summary),'utf8'),c.final()]);await mkdir(join(dir,'encrypted-backups'),{recursive:true})
    await writeFile(join(dir,'encrypted-backups',month+'.json.enc'),Buffer.concat([iv,c.getAuthTag(),enc]))}
  }
 }catch(e){console.error('pro-ops failed')}
}
export default defineNitroPlugin(()=>{if(process.env.JAP_DEV)return;setTimeout(tick,60000);setInterval(tick,6*3600000)})
