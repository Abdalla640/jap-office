// Trial AI assistant (demo). Answers from the office database (test data) and
// extracts data from an attached document image via on-device OCR (Tesseract.js).
// Labelled "مساعد تجريبي" in the UI. Not a production AI integration.
import mysql from 'mysql2/promise'

const cfg = () => ({
  host: process.env.NUXT_DB_HOST || process.env.DB_HOST || '127.0.0.1',
  port: Number(process.env.NUXT_DB_PORT || process.env.DB_PORT || 3306),
  user: process.env.NUXT_DB_USER || process.env.DB_USER || 'jap',
  password: process.env.NUXT_DB_PASSWORD || process.env.DB_PASSWORD || '',
  database: process.env.NUXT_DB_DATABASE || process.env.DB_DATABASE || 'jap',
  timezone: '+04:00'
})

const ar = (d: any) => (d ? new Date(d).toLocaleDateString('en-GB') : '')
const days = (d: any) => Math.ceil((new Date(d).getTime() - Date.now()) / 86400000)

async function answerMessage(msg: string, db: any): Promise<string> {
  const m = msg || ''
  const wantsRes = /إقام|اقام|رخصة/.test(m)
  const near = async (col: string, label: string) => {
    const [rows] = await db.query(
      `SELECT name_ar, name_en, file_no, ${col} d FROM employees WHERE ${col} IS NOT NULL AND ${col} >= CURDATE() AND ${col} <= DATE_ADD(CURDATE(), INTERVAL 60 DAY) AND status='active' ORDER BY ${col} LIMIT 8`) as any
    if (!rows.length) return `لا توجد ${label} تنتهي خلال 60 يومًا.`
    const list = rows.map((r: any) => `• ${r.name_ar || r.name_en} (ملف ${r.file_no}) — تنتهي ${ar(r.d)}، متبقٍ ${days(r.d)} يوم`).join('\n')
    return `${rows.length} ${rows.length === 1 ? 'موظف' : 'موظفون'} لديهم ${label} تنتهي قريبًا:\n${list}`
  }
  if (/إجازة|اجازة|leave/i.test(m)) {
    const [rows] = await db.query(`SELECT name_ar, name_en, file_no FROM employees WHERE status='leave' LIMIT 10`) as any
    if (!rows.length) return 'لا يوجد موظفون في إجازة حاليًا.'
    return `${rows.length} في إجازة حاليًا:\n` + rows.map((r: any) => `• ${r.name_ar || r.name_en} (ملف ${r.file_no})`).join('\n')
  }
  if (/كم|عدد|إجمالي|total|count/i.test(m)) {
    const [[a]] = await db.query(`SELECT COUNT(*) c FROM employees WHERE status='active'`) as any
    const [[l]] = await db.query(`SELECT COUNT(*) c FROM employees WHERE status='leave'`) as any
    const [[e]] = await db.query(`SELECT COUNT(*) c FROM employees WHERE status='ended' OR cancelled_on IS NOT NULL`) as any
    return `إجمالي الموظفين على رأس العمل ${a.c}، وفي إجازة ${l.c}، والمنتهية خدماتهم ${e.c}.`
  }
  if (wantsRes) return near('visa_expiry', 'إقامات')
  if (/جواز/.test(m)) return near('passport_expiry', 'جوازات')
  if (/هوية|إماراتية/.test(m)) return near('emirates_id_expiry', 'هويات إماراتية')
  const nm = m.replace(/^(من هو|مين|ابحث عن|بحث)\s*/,'').trim()
  if (nm.length >= 3) {
    const [rows] = await db.query(`SELECT name_ar,name_en,file_no,job_title,status FROM employees WHERE name_ar LIKE ? OR name_en LIKE ? OR file_no = ? LIMIT 5`, [`%${nm}%`, `%${nm}%`, nm]) as any
    if (rows.length) return 'وجدت:\n' + rows.map((r: any) => `• ${r.name_ar || r.name_en} — ملف ${r.file_no} — ${r.job_title || ''}`).join('\n')
  }
  return 'أستطيع الإجابة عن أسئلة مثل: «مين إقامته بتنتهي قريب؟»، «كم عدد الموظفين؟»، «من في إجازة؟» — ويمكنك إرفاق صورة مستند (جواز/هوية) لاستخراج بياناته. هذه نسخة تجريبية تعمل على البيانات التجريبية.'
}

export default defineEventHandler(async (event) => {
  const db = await mysql.createConnection(cfg() as any)
  try {
    const fd = await readMultipartFormData(event).catch(() => null)
    let msg = '', file: any = null
    if (fd) {
      for (const p of fd) {
        if (p.name === 'message') msg = p.data.toString('utf8')
        if (p.name === 'file' && p.data?.length) file = p
      }
    } else {
      const b = await readBody(event).catch(() => ({})) as any
      msg = b?.message || ''
    }
    let reply = ''
    if (file) {
      try {
        const { createWorker } = await import('tesseract.js')
        const worker = await createWorker('eng')
        const { data } = await worker.recognize(file.data)
        await worker.terminate()
        const text = (data.text || '').replace(/\s+/g, ' ')
        const pno = text.match(/\b[A-Z][0-9]{6,9}\b/)?.[0] || text.match(/\b[0-9]{7,9}\b/)?.[0] || ''
        const dates = text.match(/\b(0[1-9]|[12][0-9]|3[01])[\/\-. ](0[1-9]|1[0-2])[\/\-. ](19|20)[0-9]{2}\b/g) || []
        const en = text.match(/\b([A-Z][A-Z]+(\s+[A-Z][A-Z]+){1,3})\b/)?.[0] || ''
        reply = `قرأت المستند المرفق:\n${pno ? `• رقم المستند المحتمل: ${pno}\n` : ''}${en ? `• الاسم (إنجليزي): ${en}\n` : ''}${dates.length ? `• تواريخ مقروءة: ${dates.join('، ')}\n` : ''}${!pno && !dates.length ? `النص المقروء: ${text.slice(0, 160)}` : ''}`
        if (pno) {
          const [rows] = await db.query(`SELECT name_ar,name_en,file_no,passport_expiry FROM employees WHERE passport_no=? LIMIT 1`, [pno]) as any
          reply += rows.length ? `\nمطابق في النظام: ${rows[0].name_ar || rows[0].name_en} (ملف ${rows[0].file_no})` : '\nلا يوجد موظف مطابق لهذا الرقم في النظام.'
        }
      } catch {
        reply = 'تعذّر قراءة المستند في هذه النسخة التجريبية.'
      }
      if (msg.trim()) reply += '\n\n' + await answerMessage(msg, db)
    } else {
      reply = await answerMessage(msg, db)
    }
    return { reply }
  } finally {
    await db.end()
  }
})
