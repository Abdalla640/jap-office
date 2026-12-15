// AI assistant. Data questions are answered LOCALLY from the office database by the
// intent matcher (real data never leaves the server). Questions no local intent covers
// go to Gemini 3.5 Flash (free tier, his existing AI Studio key, no card) with ONLY the user's typed text -
// never database rows. Attachment OCR stays on-device (Tesseract.js).
// Set NUXT_GEMINI_API_KEY on the host; without a key the assistant still answers all
// data questions locally and shows the supported-questions help otherwise.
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

// Real server date/time in Asia/Dubai. The assistant never relies on model knowledge for dates.
const WD = ['الأحد', 'الاثنين', 'الثلاثاء', 'الأربعاء', 'الخميس', 'الجمعة', 'السبت']
const MO = ['يناير', 'فبراير', 'مارس', 'أبريل', 'مايو', 'يونيو', 'يوليو', 'أغسطس', 'سبتمبر', 'أكتوبر', 'نوفمبر', 'ديسمبر']
function dubaiNow() {
  const now = new Date()
  const parts = new Intl.DateTimeFormat('en-GB', { timeZone: 'Asia/Dubai', weekday: 'short', day: 'numeric', month: 'numeric', year: 'numeric', hour: '2-digit', minute: '2-digit', hour12: false }).formatToParts(now)
  const g = (t: string) => parts.find(p => p.type === t)?.value || ''
  const wdEn = g('weekday')
  const wd = WD[['Sun','Mon','Tue','Wed','Thu','Fri','Sat'].indexOf(wdEn)] || wdEn
  const h = Number(g('hour')) % 24
  const ampm = h < 12 ? 'صباحًا' : 'مساءً'
  const h12 = h % 12 === 0 ? 12 : h % 12
  const dateAr = `${wd} ${Number(g('day'))} ${MO[Number(g('month')) - 1]} ${g('year')}`
  return { dateAr, timeAr: `${h12}:${g('minute')} ${ampm}`, line: `${dateAr}، الساعة ${h12}:${g('minute')} ${ampm} بتوقيت دبي` }
}

async function answerMessage(msg: string, db: any): Promise<string | null> {
  const m = msg || ''
  const wantsRes = /إقام|اقام|رخصة/.test(m)
  const near = async (col: string, label: string) => {
    const [rows] = await db.query(
      `SELECT name_ar, name_en, file_no, ${col} d FROM employees WHERE ${col} IS NOT NULL AND ${col} >= CURDATE() AND ${col} <= DATE_ADD(CURDATE(), INTERVAL 60 DAY) AND status='active' ORDER BY ${col} LIMIT 8`) as any
    if (!rows.length) return `لا توجد ${label} تنتهي خلال 60 يومًا.`
    const list = rows.map((r: any) => `• ${r.name_ar || r.name_en} (ملف ${r.file_no}) — تنتهي ${ar(r.d)}، متبقٍ ${days(r.d)} يوم`).join('\n')
    return `${rows.length} ${rows.length === 1 ? 'موظف' : 'موظفون'} لديهم ${label} تنتهي قريبًا:\n${list}`
  }
  if (/(مين|من|كم|عدد)[^\n]{0,20}في\s+(إجاز|اجاز)|في\s+(إجازة|اجازة)\s+حالي|on leave/i.test(m)) {
    const [rows] = await db.query(`SELECT name_ar, name_en, file_no FROM employees WHERE status='leave' LIMIT 10`) as any
    if (!rows.length) return 'لا يوجد موظفون في إجازة حاليًا.'
    return `${rows.length} في إجازة حاليًا:\n` + rows.map((r: any) => `• ${r.name_ar || r.name_en} (ملف ${r.file_no})`).join('\n')
  }
  if (/(كم|عدد|إجمالي|total|count)/i.test(m) && /موظف|employee/i.test(m)) {
    const [[a]] = await db.query(`SELECT COUNT(*) c FROM employees WHERE status='active'`) as any
    const [[l]] = await db.query(`SELECT COUNT(*) c FROM employees WHERE status='leave'`) as any
    const [[e]] = await db.query(`SELECT COUNT(*) c FROM employees WHERE status='ended' OR cancelled_on IS NOT NULL`) as any
    return `إجمالي الموظفين على رأس العمل ${a.c}، وفي إجازة ${l.c}، والمنتهية خدماتهم ${e.c}.`
  }
  if (wantsRes) return near('visa_expiry', 'إقامات')
  if (/جواز/.test(m)) return near('passport_expiry', 'جوازات')
  if (/هوية|إماراتية|emirates\s+id/i.test(m)) return 'انتهاء الهوية الإماراتية غير مشمول في التنبيهات. تاريخ الهوية موجود في بيانات الموظف.'
  // Salary by employee name — real query, never invented.
  if (/راتب|مرتب|salary/i.test(m)) {
    const nm = m.replace(/راتب|مرتب|salary|كم|موظف|of/gi, '').replace(/^(من هو|مين|ابحث عن|بحث)\s*/, '').trim()
    if (!nm || nm.length < 2) return 'اسأل بصيغة: «راتب <اسم الموظف>».'
    const [rows] = await db.query(`SELECT name_ar,name_en,file_no,basic_salary,total_salary FROM employees WHERE name_ar LIKE ? OR name_en LIKE ? OR file_no = ? LIMIT 5`, [`%${nm}%`, `%${nm}%`, nm]) as any
    if (!rows.length) return `لا يوجد موظف مطابق لـ«${nm}» في النظام.`
    return rows.map((r: any) => `• ${r.name_ar || r.name_en} (ملف ${r.file_no}): الأساسي ${r.basic_salary ?? '—'}، الإجمالي ${r.total_salary ?? '—'}`).join('\n')
  }
  // Today's date / current time — answered from the server clock (Dubai), never from model knowledge.
  if (/تاريخ|الساع[ةه]|الوقت|كم اليوم|اليوم كم|أي يوم|اي يوم|النهاردة|date today|time now/i.test(m)) {
    const t = dubaiNow()
    return `اليوم ${t.dateAr}، والساعة الآن ${t.timeAr} بتوقيت دبي.`
  }
  const nm = m.replace(/^(من هو|مين|ابحث عن|بحث)\s*/,'').trim()
  if (nm.length >= 3) {
    const [rows] = await db.query(`SELECT name_ar,name_en,file_no,job_title,status FROM employees WHERE name_ar LIKE ? OR name_en LIKE ? OR file_no = ? LIMIT 5`, [`%${nm}%`, `%${nm}%`, nm]) as any
    if (rows.length) return 'وجدت:\n' + rows.map((r: any) => `• ${r.name_ar || r.name_en} — ملف ${r.file_no} — ${r.job_title || ''}`).join('\n')
  }
  return null
}


const HELP = 'أستطيع الإجابة فورًا عن: «مين إقامته بتنتهي قريب؟»، «جوازات تنتهي قريبًا»، «كم عدد الموظفين؟»، «من في إجازة؟»، والبحث باسم أي موظف — ويمكنك إرفاق صورة مستند لاستخراج بياناته.'

// General questions only: sends the user's typed message (never database rows) to Gemini,
// with the real server date/time (Dubai) injected and the last few turns for correction context.
async function aiAnswer(msg: string, history: { role: string, text: string }[] = []): Promise<string | null> {
  const key = process.env.NUXT_GEMINI_API_KEY || process.env.GEMINI_API_KEY || ''
  if (!key) { console.error('gemini: API key is empty') ; return null }
  if (!msg.trim()) return null
  const t = dubaiNow()
  const sys = 'أنت مساعد ذكاء اصطناعي عام (Gemini) داخل نظام مكتب قصر جبل علي. أجب عن أي سؤال يطرحه المستخدم — عامًا كان أو متعلقًا بالعمل — بلغة السؤال نفسها، بوضوح واختصار.\n'
    + `التاريخ والوقت الحقيقيان الآن: ${t.line}. هذه هي الحقيقة الوحيدة للتاريخ والوقت — استخدمها دائمًا في أي إجابة عن التاريخ أو الوقت أو «اليوم» أو «أمس» أو «غدًا»، وتجاهل أي تاريخ تعرفه من تدريبك.\n`
    + 'إذا قال المستخدم إن إجابتك السابقة خاطئة (مثل «لا غلط» أو «غلط» أو «بياناتك غلط»)، فاعتذر بجملة قصيرة واحدة ثم أعطِ المعلومة الصحيحة فورًا معتمدًا على الحقائق أعلاه وسياق المحادثة، ولا تكتفِ باعتذار عام ولا تطلب توضيحًا إن كان التصحيح ممكنًا.\n'
    + 'ليس لديك أي وصول إلى قاعدة بيانات المكتب. أي سؤال عن موظف أو إقامة أو جواز أو راتب أو إجازة محفوظة في النظام: لا تخترع اسمًا أو رقمًا أو مبلغًا أبدًا، وإن لم تكن متأكدًا فقل صراحة إنك غير متأكد ووجّهه لصيغة مدعومة مثل «مين إقامته بتنتهي قريب؟» أو «كم عدد الموظفين؟» أو «راتب <اسم الموظف>» أو اسم الموظف للبحث عنه.'
  const turns = history.slice(-8).filter(h => h && typeof h.text === 'string' && h.text.trim()).map(h => ({ role: h.role === 'model' ? 'model' : 'user', parts: [{ text: String(h.text).slice(0, 1000) }] }))
  const contents = [...turns, { role: 'user', parts: [{ text: msg.slice(0, 2000) }] }]
  // One retry after a short pause, on the LIGHTER model: live logs (Dec 9) showed the canned menu
  // appears when gemini-3.5-flash 503s under high demand or crosses the timeout. The retry uses
  // gemini-3.5-flash-lite (confirmed working with his key) with a wider window, so a busy primary
  // never surfaces as the canned help menu.
  const MODELS: [string, number][] = [['gemini-3.5-flash', 8000], ['gemini-3.5-flash-lite', 25000]]
  for (let attempt = 0; attempt < MODELS.length; attempt++) {
    const [model, budget] = MODELS[attempt]!
    if (attempt) { console.error('gemini: primary failed, retrying with', model); await new Promise(res => setTimeout(res, 1500)) }
    const ctrl = new AbortController()
    const timer = setTimeout(() => ctrl.abort(), budget)
    try {
      const r = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', 'x-goog-api-key': key },
      signal: ctrl.signal,
      body: JSON.stringify({
        systemInstruction: { parts: [{ text: sys }] },
        contents,
        generationConfig: { temperature: 0.3, maxOutputTokens: 500 }
      })
    })
      if (!r.ok) { console.error('gemini: non-ok', model, r.status, (await r.text()).slice(0, 300)); continue }
      const j: any = await r.json()
      const parts = j?.candidates?.[0]?.content?.parts
      const txt = Array.isArray(parts) ? parts.map((p: any) => p?.text || '').join('') : ''
      if (!txt.trim()) { console.error('gemini: empty text', JSON.stringify(j).slice(0, 300)); continue }
      return txt.trim()
    } catch (e) { console.error('gemini: fetch error', model, e) } finally { clearTimeout(timer) }
  }
  return null
}

export default defineEventHandler(async (event) => {
  // Signed-in users only (office or manager): answers include salaries and passport
  // matching, and general questions spend the office Gemini quota. Checked before
  // opening the DB connection or reading the uploaded file.
  await requireUser(event)
  const db = await mysql.createConnection(cfg() as any)
  try {
    const fd = await readMultipartFormData(event).catch(() => null)
    let msg = '', file: any = null, history: { role: string, text: string }[] = []
    if (fd) {
      for (const p of fd) {
        if (p.name === 'message') msg = p.data.toString('utf8')
        if (p.name === 'history') { try { const h = JSON.parse(p.data.toString('utf8')); if (Array.isArray(h)) history = h.slice(-8) } catch {} }
        if (p.name === 'file' && p.data?.length) file = p
      }
    } else {
      const b = await readBody(event).catch(() => ({})) as any
      msg = b?.message || ''
      if (Array.isArray(b?.history)) history = b.history.slice(-8)
    }
    let reply = ''
    // Cap the OCR upload (there was no limit before): a document photo is far below this.
    if (file && file.data.length > 10_000_000) throw createError({ statusCode: 413, statusMessage: 'file_too_large' })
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
        reply = 'تعذّرت قراءة المستند، جرّب صورة أوضح.'
      }
      if (msg.trim()) reply += '\n\n' + ((await answerMessage(msg, db)) ?? (await aiAnswer(msg, history)) ?? HELP)
    } else {
      reply = (await answerMessage(msg, db)) ?? (await aiAnswer(msg, history)) ?? HELP
    }
    return { reply }
  } finally {
    await db.end()
  }
})
