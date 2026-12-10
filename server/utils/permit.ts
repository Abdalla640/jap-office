// Entry-permit automation: parse an approved "Entry permit" PDF (DNRD eVisa), create the employee file, file the permit page + cropped photo,
// and write a permanent notice to the office. Reads only: this code never sends email (his red line).
import { execFile } from 'node:child_process'
import { promisify } from 'node:util'
import { mkdtemp, writeFile, readFile, rm, readdir } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
const run = promisify(execFile)

export type PermitData = { app_no: string, permit_no: string, issued: string, valid_until: string, uid: string, name_en: string, name_ar: string, nationality: string, passport_no: string, dob: string, profession: string }

const clean = (s: string) => s.normalize('NFKC').replace(/[\u200e\u200f\u202a-\u202e\u2066-\u2069\u3164\u1160]/g, '')
const isoDate = (s: string, order: 'dmy' | 'ymd') => { const m = s.match(/(\d{1,4})[-/](\d{1,2})[-/](\d{1,4})/); if (!m) return ''; return order === 'dmy' ? `${m[3]}-${m[2]!.padStart(2, '0')}-${m[1]!.padStart(2, '0')}` : `${m[1]}-${m[2]!.padStart(2, '0')}-${m[3]!.padStart(2, '0')}` }
const titleCase = (s: string) => s.toLowerCase().replace(/(^|[\s-])([a-z])/g, (_m, a, b) => a + b.toUpperCase())

export function parsePermitText(raw: string): PermitData | null {
  const lines = clean(raw).split('\n')
  const find = (re: RegExp) => { for (let i = 0; i < lines.length; i++) { const m = lines[i]!.match(re); if (m) return { m, i } } return null }
  const permit = find(/ENTRY PERMIT NO\s*:\s*(\d{3}\/\d{4}\/\d+)/i)
  if (!permit) return null
  const issued = find(/Date\s*&\s*Place of Issue\s*:\s*(\d{2}-\d{2}-\d{4})/i)
  const valid = find(/Valid Until\s*:\s*(\d{2}-\d{2}-\d{4})/i)
  const uid = find(/U\.I\.D\. No\.\s*:\s*(\d+)/i)
  const nat = find(/Nationality\s*:\s*([A-Za-z][A-Za-z .'-]*?)(?:\s{2,}|$)/)
  const dob = find(/Date of Birth\s*:\s*(\d{2}\/\d{2}\/\d{4})/i)
  const pp = find(/Passport No\.\s*:\s*(?:\w+\s*\/\s*)?([A-Z0-9]{5,})/i)
  const job = find(/Profession\s*:\s*([A-Za-z][A-Za-z .&'/-]*?)(?:\s{2,}|$)/)
  const fn = find(/Full Name\s*:\s*(.*)$/)
  if (!fn || !nat || !dob || !pp) return null
  // English name: same row (before the Arabic), the row above when it starts with a title, the row below when it is plain capitals.
  const rest = fn.m[1]!
  const enParts: string[] = []
  const latin = rest.match(/^([A-Za-z][A-Za-z .'-]*?)(?:\s{2,}|$)/)
  const above = lines[fn.i - 1] || ''
  const below = lines[fn.i + 1] || ''
  if (/^\s*(Mr|Ms|Mrs|Miss)\.\s+[A-Z]/.test(above)) enParts.push(above.trim())
  if (latin) enParts.push(latin[1]!.trim())
  if (/^\s{10,}[A-Z][A-Z .'-]+\s*$/.test(below) && !/:/.test(below)) enParts.push(below.trim())
  const name_en = enParts.join(' ').replace(/^(Mr|Ms|Mrs|Miss)\.\s*/i, '').replace(/\s+/g, ' ').trim()
  // Arabic name: the Arabic run on the Full Name row, minus the label that follows it.
  const arRow = rest.replace(/:?\s*الاسم الكامل.*$/, '')
  const ar = (arRow.match(/[\u0600-\u06FF][\u0600-\u06FF\s]*/g) || []).join(' ').replace(/\s+/g, ' ').trim()
  if (!name_en || !ar) return null
  const app = (clean(raw).match(/\b(\d{12,})\/1\b/) || [])[1] || ''
  return {
    app_no: app, permit_no: permit.m[1]!, issued: issued ? isoDate(issued.m[1]!, 'dmy') : '', valid_until: valid ? isoDate(valid.m[1]!, 'dmy') : '', uid: uid?.m[1] || '',
    name_en, name_ar: ar, nationality: titleCase(nat.m[1]!.trim()), passport_no: pp.m[1]!.toUpperCase(), dob: isoDate(dob.m[1]!, 'dmy'), profession: (job?.m[1] || '').trim().toUpperCase()
  }
}

// Page-1 photo: the portrait-ish embedded JPEG. Its display ratio comes from the pdf ppi, so a stretched image is put back to its true shape.
async function extractPhoto(dir: string, pdf: string): Promise<Buffer | null> {
  const list = (await run('pdfimages', ['-list', '-f', '1', '-l', '1', pdf])).stdout.split('\n').slice(2)
  let pick: { n: number, w: number, h: number, xp: number, yp: number } | null = null
  for (const ln of list) {
    const p = ln.trim().split(/\s+/)
    if (p.length < 14 || p[2] !== 'image' || p[8] !== 'jpeg') continue
    const w = +p[3]!, h = +p[4]!, xp = +p[12]!, yp = +p[13]!
    if (w >= 250 && h >= 250 && w / h > 0.6 && w / h < 1.6 && (!pick || w * h > pick.w * pick.h)) pick = { n: +p[1]!, w, h, xp, yp }
  }
  if (!pick) return null
  await run('pdfimages', ['-f', '1', '-l', '1', '-j', pdf, join(dir, 'img')])
  const files = await readdir(dir)
  const f = files.find(x => x.startsWith('img-') && x.endsWith('.jpg') && +x.slice(4, -4) === pick!.n)
  if (!f) return null
  let buf = await readFile(join(dir, f))
  const wantH = Math.round(pick.w * (pick.h / pick.yp) / (pick.w / pick.xp))
  if (pick.xp && pick.yp && Math.abs(wantH - pick.h) / pick.h > 0.03) buf = await resizeJpeg(buf, pick.w, wantH).catch(() => buf)
  return buf
}
async function resizeJpeg(buf: Buffer, w: number, h: number): Promise<Buffer> {
  const { chromium } = await import('playwright')
  const b = await chromium.launch({ executablePath: process.env.PDF_CHROME_PATH || undefined })
  try {
    const p = await b.newPage({ viewport: { width: w, height: h } })
    await p.setContent(`<body style="margin:0"><img id=i style="display:block;width:${w}px;height:${h}px" src="data:image/jpeg;base64,${buf.toString('base64')}"></body>`)
    await p.waitForFunction(() => (document.getElementById('i') as HTMLImageElement).complete)
    return Buffer.from(await p.screenshot({ type: 'jpeg', quality: 92 }))
  } finally { await b.close() }
}

const normName = (s: string) => s.toUpperCase().replace(/[^A-Z0-9\u0600-\u06FF]+/g, ' ').replace(/[\u064B-\u0652]/g, '').trim()
const normAr = (s: string) => s.replace(/[\u064B-\u0652\u0640]/g, '').replace(/[أإآ]/g, 'ا').replace(/ى/g, 'ي').replace(/ة/g, 'ه').replace(/\s+/g, ' ').trim()

async function notice(conn: any, n: { kind: string, title_ar: string, title_en: string, body_ar: string, body_en: string, link?: string, file_no?: string | null }) {
  await conn.execute('INSERT INTO office_notices (kind,title_ar,title_en,body_ar,body_en,link,file_no) VALUES (?,?,?,?,?,?,?)', [n.kind, n.title_ar, n.title_en, n.body_ar, n.body_en, n.link || '', n.file_no || null])
}

export type PermitResult = { status: 'created' | 'duplicate' | 'already_imported' | 'unreadable', file_no?: string, permit_no?: string, matched?: string }

export async function importPermitPdf(pdf: Buffer, ref: string, opts: { userId?: number | null } = {}): Promise<PermitResult> {
  const pool = db()
  const [seen] = await pool.execute('SELECT status,file_no,permit_no FROM permit_imports WHERE ref=?', [ref]) as any
  if (seen.length) return { status: 'already_imported', file_no: seen[0].file_no || undefined, permit_no: seen[0].permit_no }
  const dir = await mkdtemp(join(tmpdir(), 'permit-'))
  try {
    const path = join(dir, 'p.pdf')
    await writeFile(path, pdf)
    const text = (await run('pdftotext', ['-layout', '-f', '1', '-l', '1', path, '-'], { maxBuffer: 5_000_000 })).stdout
    const d = parsePermitText(text)
    if (!d) {
      const conn = await pool.getConnection()
      try {
        await conn.beginTransaction()
        await conn.execute("INSERT INTO permit_imports (ref,status) VALUES (?,'unreadable')", [ref])
        await notice(conn, { kind: 'permit_unreadable', title_ar: 'تصريح دخول لم يُقرأ تلقائيًا', title_en: 'Entry permit could not be read automatically', body_ar: 'وصل تصريح دخول معتمد لكن النظام لم يستطع قراءة بياناته. لم يُنشأ أي ملف. المطلوب من المكتب: مراجعة الإيميل وإنشاء الملف يدويًا.', body_en: 'An approved entry permit arrived but its data could not be read. No file was created. Needed from the office: review the email and create the file by hand.' })
        await conn.commit()
      } catch (e) { try { await conn.rollback() } catch {} throw e } finally { conn.release() }
      return { status: 'unreadable' }
    }
    // Existing record by passport or name: never create a new one.
    const [emps] = await pool.query('SELECT file_no,name_en,name_ar,passport_no FROM employees') as any
    const pp = d.passport_no.replace(/[^A-Z0-9]/g, '')
    const match = emps.find((e: any) => (e.passport_no || '').toUpperCase().replace(/[^A-Z0-9]/g, '') === pp) || emps.find((e: any) => normName(e.name_en || '') === normName(d.name_en)) || emps.find((e: any) => e.name_ar && normAr(e.name_ar) === normAr(d.name_ar))
    if (match) {
      const conn = await pool.getConnection()
      try {
        await conn.beginTransaction()
        await conn.execute("INSERT INTO permit_imports (ref,permit_no,status,file_no) VALUES (?,?,'duplicate',?)", [ref, d.permit_no, match.file_no])
        await notice(conn, { kind: 'permit_duplicate', title_ar: `تصريح دخول لموظف موجود: ${match.file_no}`, title_en: `Entry permit for an existing employee: ${match.file_no}`,
          body_ar: `تصريح ${d.permit_no} (${d.name_ar}) يطابق ملفًا موجودًا برقم ${match.file_no}. لم يُنشأ ملف جديد ولم يتغير الملف الموجود. صلاحية التصريح حتى ${d.valid_until}.`,
          body_en: `Permit ${d.permit_no} (${d.name_en}) matches the existing file ${match.file_no}. No new file was created and the existing file was not changed. Valid until ${d.valid_until}.`, link: `/employees/${match.file_no}`, file_no: match.file_no })
        await audit(conn, opts.userId ?? null, 'permit_duplicate', 'employee', match.file_no, d.permit_no)
        await conn.commit()
      } catch (e) { try { await conn.rollback() } catch {} throw e } finally { conn.release() }
      return { status: 'duplicate', file_no: match.file_no, permit_no: d.permit_no, matched: match.file_no }
    }
    // Page image + photo.
    await run('pdftoppm', ['-jpeg', '-r', '110', '-f', '1', '-l', '1', '-jpegopt', 'quality=82', path, join(dir, 'page')])
    const pageFile = (await readdir(dir)).find(x => x.startsWith('page') && x.endsWith('.jpg'))
    const pageImg = pageFile ? await readFile(join(dir, pageFile)) : null
    const photo = await extractPhoto(dir, path).catch(() => null)
    const conn = await pool.getConnection()
    try {
      await conn.beginTransaction()
      let fileNo = ''
      for (let attempt = 0; attempt < 5; attempt++) {
        const [[mx]] = await conn.query("SELECT MAX(CAST(file_no AS UNSIGNED)) m FROM employees WHERE file_no REGEXP '^[0-9]+$'") as any
        fileNo = String((mx?.m || 60000) + 1 + attempt)
        const [dup] = await conn.execute('SELECT 1 FROM employees WHERE file_no=?', [fileNo]) as any
        if (!dup.length) break
      }
      await conn.execute("INSERT INTO employees (file_no,name_en,name_ar,nationality,job_title,work_place_ar,work_place_en,passport_no,date_of_birth,status) VALUES (?,?,?,?,?,?,?,?,?,'active')",
        [fileNo, d.name_en, d.name_ar, d.nationality, d.profession, 'قصر جبل علي', 'Jebel Ali Palace', d.passport_no, d.dob || null])
      for (const [kind, buf] of [['other', pageImg], ['photo', photo]] as const) {
        if (buf && buf.length < 2_000_000) await conn.execute("INSERT INTO employee_documents (file_no,kind,page_no,storage,b2_key,mime,data,uploaded_by) VALUES (?,?,1,'db',NULL,'image/jpeg',?,?)", [fileNo, kind, buf, opts.userId ?? null])
      }
      await conn.execute("INSERT INTO permit_imports (ref,permit_no,status,file_no) VALUES (?,?,'created',?)", [ref, d.permit_no, fileNo])
      if (d.app_no) await conn.execute("INSERT INTO permit_imports (ref,permit_no,status,file_no) VALUES (?,?,'created',?) ON DUPLICATE KEY UPDATE status='created', file_no=VALUES(file_no)", [`app-${d.app_no}`, d.permit_no, fileNo])
      await notice(conn, { kind: 'permit_created', title_ar: `تم إنشاء ملف موظف جديد ${fileNo}`, title_en: `New employee file ${fileNo} created`,
        body_ar: `${d.name_ar}. أُنشئ تلقائيًا من تصريح الدخول ${d.permit_no} (صالح حتى ${d.valid_until}، الرقم الموحد ${d.uid}). حُفظت ورقة التصريح في المستندات${photo ? ' والصورة الشخصية مقصوصة من التصريح' : ' ولم تُوجد صورة في التصريح'}. المطلوب من المكتب: الراتب وتاريخ التعيين والهواتف ورقم الهوية.`,
        body_en: `${d.name_en}. Created automatically from entry permit ${d.permit_no} (valid until ${d.valid_until}, UID ${d.uid}). The permit page was saved to the documents${photo ? ' and the photo was cropped from the permit' : ' and no photo was found in the permit'}. Needed from the office: salary, join date, phones and Emirates ID.`, link: `/employees/${fileNo}`, file_no: fileNo })
      await audit(conn, opts.userId ?? null, 'permit_create', 'employee', fileNo, `${d.permit_no} ${d.name_en}`)
      await conn.commit()
      return { status: 'created', file_no: fileNo, permit_no: d.permit_no }
    } catch (e) { try { await conn.rollback() } catch {} throw e } finally { conn.release() }
  } finally { await rm(dir, { recursive: true, force: true }) }
}
