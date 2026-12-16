<script setup lang="ts">
import { expiryAlertFields as expFields, nearestAlertExpiry } from '../../../shared/expiryAlerts'
const route = useRoute(); const { t, locale } = useI18n(); const localePath = useLocalePath()
const { data, error, refresh } = await useFetch<any>(`/api/employees/${route.params.fileNo}`, { headers: useRequestHeaders(['cookie']) })
async function restore() { await $fetch(`/api/employees/${route.params.fileNo}/restore`, { method: 'POST' }); await refresh() }
const edit = ref(false)
const { data: me } = useNuxtData('me')
async function saved() { edit.value = false; await refreshNuxtData() }
async function toggleRenewal() { await $fetch(`/api/employees/${route.params.fileNo}/renewal`, { method: 'PUT', body: { under_renewal: !(data.value as any)?.under_renewal } }); await refresh() }
const DOC_KINDS = ['photo', 'passport', 'eid_front', 'eid_back', 'residence', 'insurance', 'contract', 'offer', 'licence', 'payslip', 'other']
// Driving licence card only for drivers (user, Dec 9 2026), but always shown if a scan exists.
const isDriver = computed(() => /driver|سائق/i.test(`${data.value?.job_title || ''} ${data.value?.job_title_ar || ''}`))
const docKinds = computed(() => DOC_KINDS.filter(k => k !== 'licence' || isDriver.value || !!docMap.value.licence))
const docMsg = ref('')
const dragK = ref('')
// Requests filed for this employee, filed directly from the file (user, Dec 9 2026).
const { data: reqs, refresh: refreshReqs } = await useFetch<any>('/api/letters', { query: { scope: 'forms', q: String(useRoute().params.fileNo), size: 100 }, headers: useRequestHeaders(['cookie']) })
const docMap = computed<Record<string, string>>(() => { const m: Record<string, string> = {}; for (const d of (data.value?.documents || [])) m[d.kind] = String(d.created_at); return m })
const docPages = computed<Record<string, number>>(() => { const m: Record<string, number> = {}; for (const d of (data.value?.documents || [])) m[d.kind] = Number(d.pages || 1); return m })
const docMime = computed<Record<string, string>>(() => { const m: Record<string, string> = {}; for (const d of (data.value?.documents || [])) m[d.kind] = String(d.mime || ''); return m })
async function upload(e: any, kind: string) {
  const f = e?.dataTransfer ? e.dataTransfer.files?.[0] : e.target.files?.[0]; docMsg.value = ''
  if (e?.target && 'value' in e.target) e.target.value = ''
  if (!f) return
  const ar = locale.value === 'ar'
  // Some browsers/OSes report an empty or generic type for PDFs, so fall back to the extension.
  const mime = ['image/jpeg', 'image/png', 'application/pdf'].includes(f.type) ? f.type
    : /\.pdf$/i.test(f.name) ? 'application/pdf' : /\.png$/i.test(f.name) ? 'image/png' : /\.jpe?g$/i.test(f.name) ? 'image/jpeg' : ''
  if (!mime) { docMsg.value = ar ? 'نوع الملف غير مدعوم — ارفع صورة JPEG أو PNG أو ملف PDF' : 'Unsupported file type — upload a JPEG or PNG image or a PDF file'; return }
  if (mime === 'application/pdf' && kind === 'photo') { docMsg.value = ar ? 'الصورة الشخصية لازم تكون صورة JPEG أو PNG، مش PDF' : 'The personal photo must be a JPEG or PNG image, not a PDF'; return }
  if (f.size > 2_000_000) { docMsg.value = ar ? 'الملف أكبر من 2 ميجا — صغّره وحاول تاني' : 'File is larger than 2 MB — shrink it and try again'; return }
  const r = new FileReader()
  r.onload = async () => {
    // Normalise the data-URL prefix to the detected type (FileReader may emit an empty/generic one).
    const data = String(r.result).replace(/^data:[^;]*;base64,/, `data:${mime};base64,`)
    try { await $fetch(`/api/employees/${route.params.fileNo}/documents/${kind}`, { method: 'POST', body: { data } }); await refresh() }
    catch (err: any) { docMsg.value = (err?.data?.statusMessage || err?.statusMessage) === 'file_too_large' ? (ar ? 'الملف أكبر من 2 ميجا — صغّره وحاول تاني' : 'File is larger than 2 MB — shrink it and try again') : (ar ? 'تعذّر رفع الملف — تأكد إنه صورة JPEG/PNG أو PDF سليم حتى 2 ميجا' : 'Upload failed — make sure it is a valid JPEG/PNG image or PDF up to 2 MB') }
  }
  r.readAsDataURL(f)
}
async function delDoc(kind: string) { if (!confirm(t('emp.delDocConfirm'))) return; try { await $fetch(`/api/employees/${route.params.fileNo}/documents/${kind}`, { method: 'DELETE' }); await refresh() } catch { docMsg.value = t('form.error') } }
const bankEdit = ref(false); const bankMsg = ref('')
const bankForm = reactive<Record<string, string>>({ iban: '', swift: '', payroll_card: '' })
function startBank() { const b = (data.value as any)?.bank || {}; bankForm.iban = b.iban || ''; bankForm.swift = b.swift || ''; bankForm.payroll_card = b.payroll_card || ''; bankMsg.value = ''; bankEdit.value = true }
async function saveBank() {
  bankMsg.value = ''
  try { await $fetch(`/api/employees/${route.params.fileNo}/bank`, { method: 'PUT', body: { ...bankForm } }); bankEdit.value = false; await refresh() }
  catch { bankMsg.value = t('form.error') }
}
const dates = ['passport_expiry', 'emirates_id_expiry', 'visa_expiry', 'date_of_birth', 'join_date', 'last_travel_date', 'last_return_date']
// Design variants (user picks, Dec 9 2026): ?d=1 classic / 2 modern / 3 compact
const d = String(route.query.d || '1')
// Employee file tabs (his Dec 9 approval: بيانات / وثائق / إجازات / راتب / خطابات instead of one long page)
const tab = ref(['data', 'docs', 'leaves', 'pay', 'letters', 'time'].includes(String(route.query.tab)) ? String(route.query.tab) : 'data')
const expCls = (v: any) => { if (!v) return ''; const days = Math.floor((new Date(String(v).slice(0, 10)).getTime() - Date.now()) / 86400000); return days < 0 ? 'ex' : days <= 60 ? 'soon' : 'ok' }
const grpJob = ['job_title', 'job_title_ar', 'join_date', 'total_salary', 'basic_salary']
const grpPersonal = ['nationality', 'gender', 'date_of_birth', 'status', 'last_travel_date', 'last_return_date']
const grpIds = ['passport_no', 'passport_issue', 'emirates_id_no', 'residence_file_no', 'passport_expiry', 'emirates_id_expiry', 'visa_expiry', 'visa_from', 'phone_dubai', 'phone_home']
const photoUrl = computed(() => docMap.value.photo ? `/api/employees/${route.params.fileNo}/documents/photo?t=${docMap.value.photo}` : '')
const fmtD = (v: string) => v.slice(8, 10) + '/' + v.slice(5, 7) + '/' + v.slice(0, 4)
const nearest = computed(() => nearestAlertExpiry(data.value || {})?.slice(0, 10) || '')
// d4 (V211 layout, user Dec 9 2026): inline document preview pane + print-on-white.
import { LEAVE_ALLOWANCE, usedPaid } from '../../../shared/leave'
import { typeLabel } from '../../../shared/letters'
const aprLabel = (a: string) => a ? (({ submitted: locale.value === 'ar' ? 'بانتظار المدير' : 'Awaiting manager', returned: locale.value === 'ar' ? 'مرجع للتعديل' : 'Returned', rejected: locale.value === 'ar' ? 'مرفوض' : 'Rejected', cancelled: locale.value === 'ar' ? 'ملغى' : 'Cancelled' } as any)[a] || a) : ''
const leaveBal = computed(() => LEAVE_ALLOWANCE - usedPaid((data.value?.leaves || []) as any))
// Employee timeline (his Dec 9 approval: hiring, renewals, leaves, letters with dates)
const timeline = computed(() => {
  const ev: { date: string; icon: string; text: string }[] = []
  const d = data.value as any; if (!d) return ev
  const ar = locale.value === 'ar'
  if (d.join_date) ev.push({ date: String(d.join_date).slice(0, 10), icon: 'i-lucide-briefcase', text: t('emp.tl_join') })
  for (const k of Object.keys(docMap.value)) ev.push({ date: docMap.value[k].slice(0, 10), icon: 'i-lucide-file-badge', text: t('emp.tl_doc') + ': ' + t('doc.' + k) })
  for (const l of (d.leaves || [])) ev.push({ date: String(l.start_date).slice(0, 10), icon: 'i-lucide-calendar-days', text: t('emp.tl_leave') + ': ' + l.ltype + ' (' + String(l.start_date).slice(0, 10) + ' - ' + String(l.end_date).slice(0, 10) + ')' })
  for (const l of (d.letters || [])) ev.push({ date: String(l.issued_at || '').slice(0, 10), icon: 'i-lucide-file-text', text: t('emp.tl_letter') + ': ' + (ar ? typeLabel(l.type, 'ar') : l.type) + ' ' + (l.ref_no || '—') })
  for (const h of (d.salary_history || [])) ev.push({ date: String(h.effective_from).slice(0, 10), icon: 'i-lucide-banknote', text: t('emp.tl_salary') + ': ' + h.total_salary + (h.reason ? ' - ' + h.reason : '') })
  return ev.filter(e => e.date).sort((a, b) => b.date.localeCompare(a.date))
})
const notesVal = ref(''); const notesMsg = ref('')
watchEffect(() => { notesVal.value = String((data.value as any)?.notes || '') })
async function saveNotes() { notesMsg.value = ''; try { await $fetch(`/api/employees/${route.params.fileNo}`, { method: 'PUT' as any, body: { ...(data.value as any), notes: notesVal.value } }); notesMsg.value = '✓' } catch { notesMsg.value = t('form.error') } }
function printFrame(html: string) {
  const f = document.createElement('iframe')
  f.style.cssText = 'position:fixed;right:0;bottom:0;width:1px;height:1px;border:0;visibility:hidden'
  document.body.appendChild(f)
  const doc = f.contentDocument!
  doc.open(); doc.write(html); doc.close()
  setTimeout(() => { try { f.contentWindow?.focus(); f.contentWindow?.print() } catch {} setTimeout(() => f.remove(), 3000) }, 450)
}
// d4: print the employee sheet on a plain white A4 page (user, Dec 9 2026).
// Full employee file as a branded PDF (his Dec 9 approval, item 10): letterhead top/foot on every page.
function printSheet() {
  const d = data.value as any; if (!d) return
  printFrame(buildEmpSheetHtml(d, locale.value === 'ar', t, String(route.params.fileNo), !!docMap.value.photo))
}
// d4: print the work-ID card on white (full page CSS copied so the card renders identically).
function printEl(tid: string) {
  const el = document.querySelector('[data-testid="' + tid + '"]'); if (!el) return
  const css = Array.from(document.styleSheets).map(ss => { try { return Array.from(ss.cssRules).map(r => r.cssText).join('\n') } catch { return '' } }).join('\n')
  printFrame('<!doctype html><html><head><style>' + css + '</style><style>@page{size:A4;margin:12mm}body{margin:0;background:#fff}.wcard{transform:scale(.8)!important;transform-origin:top left!important;box-shadow:none!important;-webkit-print-color-adjust:exact;print-color-adjust:exact}</style></head><body>' + el.outerHTML + '</body></html>')
}
const wcw = ref<HTMLElement | null>(null); const wcScale = ref(0.5)
function wcFit() { const w = wcw.value?.clientWidth || 430; wcScale.value = w / 856 }
onMounted(() => { wcFit(); window.addEventListener('resize', wcFit) })
const pvKind = ref('')
function preview(k: string) { pvKind.value = k }
const pvUrl = computed(() => pvKind.value ? `/api/employees/${route.params.fileNo}/documents/${pvKind.value}?t=${docMap.value[pvKind.value]}` : '')
function printDoc() {
  const k = pvKind.value; if (!k) return
  const url = `/api/employees/${route.params.fileNo}/documents/${k}?t=${docMap.value[k]}`
  const f = document.createElement('iframe')
  f.style.cssText = 'position:fixed;right:0;bottom:0;width:1px;height:1px;border:0;visibility:hidden'
  if (docMime.value[k] === 'application/pdf') { f.src = url } else { f.srcdoc = '<!doctype html><html><head><style>@page{size:A4;margin:12mm}html,body{margin:0;background:#fff}body{display:flex;justify-content:center;align-items:flex-start}img{max-width:100%;max-height:270mm}</style></head><body><img src="' + url + '"></body></html>' }
  f.onload = () => { try { f.contentWindow?.focus(); f.contentWindow?.print() } catch {} setTimeout(() => f.remove(), 3000) }
  document.body.appendChild(f)
}
const salFallback = (k: string) => { const h = ((data.value as any)?.salary_history || [])[0]; return h ? h[k] : '' }
const val = (k: string) => { let v = (data.value as any)?.[k]; if ((v === null || v === undefined || v === '') && (k === 'basic_salary' || k === 'total_salary')) v = salFallback(k); if (v === null || v === undefined || v === '') return '—'; if (dates.includes(k)) { const s = String(v).slice(0, 10); return s.slice(8, 10) + '/' + s.slice(5, 7) + '/' + s.slice(0, 4) } if (k === 'status') return t('emp.' + v); if (k === 'gender') return t(v === 'f' ? 'emp.female' : 'emp.male'); if (k.endsWith('salary')) return Number(v).toLocaleString('en-US', { minimumFractionDigits: 2 }); return v }
</script>
<template>
  <div v-if="data" :class="'empv empv' + d">
    <div class="card ehdr"><div class="ehdr-photo"><img v-if="photoUrl" :src="photoUrl" alt=""><span v-else>{{ (locale === 'ar' && data.name_ar ? data.name_ar : data.name_en || '?').trim().charAt(0) }}</span></div>
      <div class="ehdr-main"><h1 data-testid="emp-name">{{ data.file_no }} · {{ locale === 'ar' && data.name_ar ? data.name_ar : data.name_en }}</h1>
        <div class="sub">{{ [locale === 'ar' && data.job_title_ar ? data.job_title_ar : data.job_title, locale === 'ar' ? data.work_place_ar || data.work_place_en : data.work_place_en, data.nationality].filter(Boolean).join(' · ') || '—' }}</div>
        <div class="tags"><span class="tag" :class="data.status === 'ended' ? 'tag-ex' : 'tag-ok'" data-testid="emp-status">{{ val('status') }}</span><span v-if="data.under_renewal" class="tag tag-soon" data-testid="renewal-badge">{{ t('emp.underRenewal') }}</span><span v-if="nearest" class="tag" :class="'tag-' + (expCls(nearest) === 'ok' ? 'ok' : expCls(nearest))" dir="ltr" data-testid="emp-nearest">{{ fmtD(nearest) }}</span><span class="tag tag-ok" data-testid="emp-leave-bal">{{ t('emp.leaveBalance') }}: {{ leaveBal }}</span></div>
        <div v-if="d === '4'" class="kv4"><span>{{ t('f.basic_salary') }}: <b dir="ltr">{{ val('basic_salary') }}</b></span><span>{{ t('f.total_salary') }}: <b dir="ltr">{{ val('total_salary') }}</b></span></div>
        <div v-if="d === '4'" class="kv4"><span>{{ t('f.passport_no') }}: <b dir="ltr">{{ val('passport_no') }}</b></span><span>{{ t('f.emirates_id_no') }}: <b dir="ltr">{{ val('emirates_id_no') }}</b></span><span>{{ t('f.residence_file_no') }}: <b dir="ltr">{{ val('residence_file_no') }}</b></span><span>{{ t('bank.iban') }}: <b dir="ltr">{{ data.bank?.iban || data.bank?.payroll_card || '—' }}</b></span></div></div>
      <div class="row ehdr-actions"><NuxtLink v-if="d === '4'" :to="localePath('/employees')" class="btn o" data-testid="back-list"><UIcon name="i-lucide-arrow-left" class="ic" />{{ t('emp.back') }}</NuxtLink><button v-if="d === '4'" class="btn" data-testid="print-sheet" @click="printSheet"><UIcon name="i-lucide-printer" class="ic" />{{ t('emp.printSheet') }}</button><NuxtLink v-if="d === '4' && (me?.role === 'office' || me?.role === 'manager')" :to="`/${locale}/requests/new?emp=${route.params.fileNo}`" class="btn o" data-testid="cancel-eos">{{ t('emp.cancelEos') }}</NuxtLink><button v-if="data.status === 'ended'" class="btn" data-testid="restore" @click="restore">{{ locale === 'ar' ? 'استرجاع للقوائم' : 'Restore to lists' }}</button><button v-if="me?.role === 'office'" class="btn" data-testid="edit-emp" @click="edit = true"><UIcon name="i-lucide-pencil" class="ic" />{{ t('form.editbtn') }}</button><button v-if="me?.role === 'office'" class="btn o" data-testid="renewal-toggle" @click="toggleRenewal">{{ data.under_renewal ? t('emp.renewalOff') : t('emp.renewalOn') }}</button></div>
      <div v-if="d !== '4'" class="esum">
        <div class="dr"><div class="l">{{ t('f.passport_no') }}</div><div class="v" style="font-weight:600" dir="ltr">{{ val('passport_no') }}</div></div>
        <div class="dr"><div class="l">{{ t('f.total_salary') }}</div><div class="v" style="font-weight:600" dir="ltr">{{ val('total_salary') }}</div></div>
        <div class="dr"><div class="l">{{ t('f.residence_file_no') }}</div><div class="v" style="font-weight:600" dir="ltr">{{ val('residence_file_no') }}</div></div>
        <div class="dr"><div class="l">{{ t('f.basic_salary') }}</div><div class="v" style="font-weight:600" dir="ltr">{{ val('basic_salary') }}</div></div>
        <div class="dr"><div class="l">{{ t('f.date_of_birth') }}</div><div class="v" style="font-weight:600" dir="ltr">{{ val('date_of_birth') }}</div></div>
      </div></div>
    <div class="exps" data-testid="exp-chips"><div v-for="k in expFields" :key="k" class="exp" :class="expCls(data[k])"><div class="l">{{ t('f.' + k) }}</div><div class="v" dir="ltr">{{ val(k) }}</div></div></div>
    <div v-if="d === '4'" class="etabs" data-testid="etabs">
      <button v-for="tb in ['data', 'docs', 'leaves', 'pay', 'letters', 'time']" :key="tb" class="etab" :class="{ on: tab === tb }" :data-testid="'tab-' + tb" @click="tab = tb">{{ t('emp.tab_' + tb) }}</button>
    </div>
    <template v-if="d === '4'">
    <div v-show="tab === 'docs'">
    <div class="d4grid">
      <div class="card" data-testid="doc-card"><b>{{ t('emp.docsTitle') }}</b>
        <div class="d4docs" style="margin-top:8px">
          <div v-for="k in docKinds" :key="k" class="d4doc" :data-testid="'doc-' + k" :class="{ d4drop: dragK === k }" @dragover.prevent="dragK = k" @dragleave="dragK = ''" @drop.prevent="dragK = ''; upload($event, k)">
            <img v-if="docMap[k] && docMime[k] !== 'application/pdf'" :src="`/api/employees/${route.params.fileNo}/documents/${k}?t=${docMap[k]}`" class="d4thumb" alt="" @click="preview(k)"><span v-else-if="docMap[k]" class="d4thumb d4pdf" @click="preview(k)"><UIcon name="i-lucide-file-text" /></span>
            <div class="d4doc-l"><b>{{ t('doc.' + k) }}</b><span class="sub" :class="docMap[k] ? '' : 'd4miss'">{{ docMap[k] ? fmtD(docMap[k].slice(0, 10)) : t('emp.noCard') }}</span><span v-if="docMap[k] && docPages[k] > 1" class="sub" dir="ltr" :data-testid="'doc-pages-' + k"><a v-for="p in docPages[k]" :key="p" :href="`/api/employees/${route.params.fileNo}/documents/${k}?p=${p}`" target="_blank" style="margin-inline-end:6px" :data-testid="'doc-page-' + k + '-' + p">{{ p }}</a></span></div>
            <div class="row" style="gap:6px;flex-shrink:0"><button v-if="docMap[k]" class="btn o s" :data-testid="'doc-view-' + k" @click="preview(k)"><UIcon name="i-lucide-eye" class="ic" />{{ t('doc.view') }}</button><label v-if="me?.role === 'office' || me?.role === 'manager'" class="btn o s" :data-testid="'doc-upload-' + k">{{ docMap[k] ? t('emp.replaceCard') : t('emp.uploadCard') }}<input type="file" :accept="k === 'photo' ? 'image/jpeg,image/png' : 'image/jpeg,image/png,application/pdf,.pdf'" style="display:none" @change="(e) => upload(e, k)" /></label><button v-if="docMap[k] && me?.role === 'office'" class="btn d s" :data-testid="'doc-del-' + k" @click="delDoc(k)">{{ t('emp.del') }}</button></div>
          </div>
        </div>
        <div v-if="docMsg" class="err" data-testid="doc-err">{{ docMsg }}</div></div>
      <div class="card d4pv" data-testid="doc-preview">
        <div class="row" style="justify-content:space-between;align-items:center"><b>{{ pvKind ? t('doc.' + pvKind) : t('emp.preview') }}</b>
          <div class="row" style="gap:6px"><button v-if="pvKind" class="btn o s" data-testid="pv-print" @click="printDoc"><UIcon name="i-lucide-printer" class="ic" />{{ t('doc.print') }}</button><button v-if="pvKind" class="btn o s" data-testid="pv-close" @click="pvKind = ''">✕</button></div></div>
        <div v-if="pvKind" class="pv-body"><img v-if="docMime[pvKind] !== 'application/pdf'" :src="pvUrl" data-testid="pv-img" alt=""><iframe v-else :src="pvUrl" data-testid="pv-pdf" style="width:100%;height:100%;border:0" /></div>
        <div v-else class="sub pv-empty" data-testid="pv-empty">{{ t('emp.pickDoc') }}</div></div>
    </div>
    <MedicalMail :items="data.medical_mail || []" :file-no="String(route.params.fileNo)" />
    <details class="card d4sec" open data-testid="work-card"><summary><b>{{ t('emp.workCard') }}</b><span class="d4arr">▾</span></summary>
      <div ref="wcw" class="wcard-wrap" :style="{ height: (540 * wcScale) + 'px' }"><div class="wcard" data-testid="wcard" :style="{ transform: 'scale(' + wcScale + ')' }">
        <img class="wcard-wm" src="/logo.png" alt="">
        <div class="wcard-frame"></div>
        <div class="wcard-t1">JEBEL ALI PALACE OFFICE</div>
        <div class="wcard-t2">For His Highness Sheikh Saeed Bin Maktoum Bin Rashid Al Maktoum</div>
        <div class="wcard-line" style="top:104px"></div>
        <div class="wcard-photo2"><img v-if="photoUrl" :src="photoUrl" alt=""><span v-else>{{ locale === 'ar' ? 'بدون صورة' : 'No photo' }}</span></div>
        <div class="wcard-info2">
          <div class="wcard-ar" :style="{ fontSize: ((data.name_ar || '').length > 24 ? '30px' : '36px') }">{{ data.name_ar || '' }}</div>
          <div class="wcard-en" :style="{ fontSize: ((data.name_en || '').length > 34 ? '17px' : '20px') }">{{ data.name_en || '' }}</div>
          <div class="wcard-job" :style="{ fontSize: (((locale === 'ar' && data.job_title_ar ? data.job_title_ar : data.job_title) || '').length > 30 ? '20px' : '24px') }">{{ locale === 'ar' && data.job_title_ar ? data.job_title_ar : data.job_title }}</div>
          <div class="wcard-eid" dir="ltr">EID {{ data.emirates_id_no || data.passport_no || '' }}</div>
        </div>
        <div class="wcard-line" style="bottom:92px"></div>
        <div class="wcard-no2"><span class="wcard-fn">FILE NO.</span><b>{{ data.file_no }}</b><span class="wcard-fn2">رقم الملف</span></div>
      </div></div>
      <button class="btn o s" data-testid="wc-print" style="margin-top:8px" @click="printEl('wcard')"><UIcon name="i-lucide-printer" class="ic" />{{ t('doc.print') }}</button><a class="btn o s" data-testid="wc-pdf" style="margin-top:8px;margin-inline-start:6px;text-decoration:none" :href="`/api/employees/${route.params.fileNo}/work-card?lang=${locale}`" download><UIcon name="i-lucide-download" class="ic" />{{ t('doc.pdf') }}</a>
    </details>
    <details class="card d4sec" open data-testid="ins-card"><summary><b>{{ t('emp.insTitle') }}</b><span class="d4arr">▾</span></summary>
      <template v-if="data.insurance">
        <div class="dr" style="margin-top:8px"><div class="l">{{ locale === 'ar' ? 'الاسم' : 'Name' }}</div><div class="l" style="font-weight:600">{{ data.insurance.name }}</div></div>
        <div class="dr"><div class="l">{{ locale === 'ar' ? 'صلة القرابة' : 'Relation' }}</div><div class="l" style="font-weight:600">{{ data.insurance.relation || '—' }}</div></div>
        <div class="dr"><div class="l">{{ locale === 'ar' ? 'الفئة' : 'Category' }}</div><div class="l" style="font-weight:600">{{ data.insurance.category || '—' }}</div></div>
        <div class="row" style="margin-top:6px"><button v-if="docMap.insurance" class="btn o s" data-testid="ins-view" @click="preview('insurance')"><UIcon name="i-lucide-eye" class="ic" />{{ t('doc.view') }}</button></div>
      </template>
      <div v-else class="sub" style="margin-top:8px">{{ t('emp.nofile') }}</div>
    </details>
    </div>
    <div v-show="tab === 'leaves'">
    <details class="card d4sec" open data-testid="leaves"><summary><b>{{ t('emp.leaveTitle') }}</b><span class="d4arr">▾</span></summary>
      <div class="row" style="justify-content:space-between;align-items:center;margin-top:8px"><div class="sub">{{ t('emp.leaveBalance') }}: <b dir="ltr" data-testid="leave-bal">{{ leaveBal }}</b></div><NuxtLink v-if="me?.role === 'office' || me?.role === 'manager'" :to="`/${locale}/requests/new?emp=${route.params.fileNo}`" class="btn s" data-testid="new-leave">{{ t('emp.newLeave') }}</NuxtLink></div>
      <table v-if="(data.leaves || []).length" style="margin-top:8px"><tbody><tr v-for="(l, i) in data.leaves" :key="i" data-testid="leave-row"><td>{{ l.ltype }}</td><td dir="ltr">{{ l.start_date }}</td><td dir="ltr">{{ l.end_date }}</td></tr></tbody></table>
      <div v-else class="sub" data-testid="leave-none" style="margin-top:8px">{{ locale === 'ar' ? 'لا توجد إجازات' : 'No leaves yet' }}</div>
    </details>
    </div>
    <div v-show="tab === 'data'">
    <details class="card d4sec" open data-testid="notes"><summary><b>{{ t('emp.notesTitle') }}</b><span class="d4arr">▾</span></summary>
      <div v-if="me?.role === 'office'"><textarea v-model="notesVal" data-testid="notes-in" rows="3" style="width:100%;margin-top:8px"></textarea>
        <div class="row" style="margin-top:6px;align-items:center"><button class="btn s" data-testid="notes-save" @click="saveNotes">{{ t('form.save') }}</button><span v-if="notesMsg" data-testid="notes-ok" style="color:#1E7A3C">{{ notesMsg }}</span></div></div>
      <div v-else class="sub" style="margin-top:8px;white-space:pre-wrap">{{ data.notes || t('emp.nofile') }}</div>
    </details>
    </div>
    <div v-show="tab === 'letters'">
    <details class="card d4sec" open data-testid="emp-letters"><summary><b>{{ t('emp.lettersTitle') }}</b><span class="d4arr">▾</span></summary>
      <table v-if="(data.letters || []).length" style="margin-top:8px"><tbody><tr v-for="l in data.letters" :key="l.id" data-testid="letter-row"><td><NuxtLink :to="`/${locale}/letters/${l.id}`">{{ l.ref_no || '—' }}</NuxtLink></td><td>{{ typeLabel(l.type, locale) }}</td><td>{{ t('letters.st_' + l.status) !== 'letters.st_' + l.status ? t('letters.st_' + l.status) : l.status }}</td><td dir="ltr">{{ l.issued_at ? fmtD(String(l.issued_at).slice(0, 10)) : '—' }}</td></tr></tbody></table>
      <div v-else class="sub" data-testid="letters-none" style="margin-top:8px">{{ locale === 'ar' ? 'لا توجد خطابات' : 'No letters yet' }}</div>
    </details>
    </div>
    <div v-show="tab === 'pay'">
    <details class="card d4sec" open data-testid="emp-payroll"><summary><b>{{ t('emp.payTitle') }}</b><span class="d4arr">▾</span></summary>
      <table v-if="(data.payroll || []).length" style="margin-top:8px"><tbody><tr v-for="(p, i) in data.payroll" :key="i" data-testid="pay-row"><td dir="ltr">{{ String(p.month).slice(5, 7) }}/{{String(p.month).slice(0, 4) }}</td><td>{{ t('pay.ch_' + p.channel) !== 'pay.ch_' + p.channel ? t('pay.ch_' + p.channel) : p.channel }}</td><td dir="ltr" style="font-weight:700">{{ p.amount }}</td><td>{{ p.remark }}</td></tr></tbody></table>
      <div v-else class="sub" data-testid="pay-none" style="margin-top:8px">{{ locale === 'ar' ? 'لا توجد رواتب مسجلة' : 'No payroll rows' }}</div>
      <template v-if="(data.salary_history || []).length"><div class="sub" style="margin-top:10px;font-weight:700" data-testid="sal-hist-title">{{ t('emp.salaryHistory') }}</div>
      <table style="margin-top:4px"><tbody><tr v-for="(h, i) in data.salary_history" :key="i" data-testid="sal-hist-row"><td dir="ltr">{{ String(h.effective_from).slice(0, 10) }}</td><td dir="ltr">{{ h.basic_salary }}</td><td dir="ltr" style="font-weight:700">{{ h.total_salary }}</td><td>{{ h.reason }}</td></tr></tbody></table></template>
    </details>
    </div>
    <div v-show="tab === 'letters'">
    <details class="card d4sec" open data-testid="emp-emails"><summary><b>{{ t('emp.emailsTitle') }}</b><span class="d4arr">▾</span></summary>
      <table v-if="(data.emails || []).length" style="margin-top:8px"><tbody><tr v-for="(e, i) in data.emails" :key="i" data-testid="email-row"><td dir="ltr">{{ String(e.at || '').slice(0, 16) }}</td><td dir="ltr">{{ e.to_addr }}</td><td>{{ e.subject }}</td></tr></tbody></table>
      <div v-else class="sub" data-testid="emails-none" style="margin-top:8px">{{ locale === 'ar' ? 'لا توجد رسائل مرسلة' : 'No emails sent' }}</div>
    </details>
    </div>
    <div v-show="tab === 'time'">
    <details class="card d4sec" open data-testid="emp-timeline"><summary><b>{{ t('emp.tl_title') }}</b><span class="d4arr">▾</span></summary>
      <div v-if="timeline.length" class="tl4" style="margin-top:8px">
        <div v-for="(e, i) in timeline" :key="i" class="tl4row" data-testid="tl-row"><UIcon :name="e.icon" class="ic" /><span class="tl4d" dir="ltr">{{ fmtD(e.date) }}</span><span class="tl4t">{{ e.text }}</span></div>
      </div>
      <div v-else class="sub" style="margin-top:8px">{{ locale === 'ar' ? 'لا توجد أحداث' : 'No events yet' }}</div>
    </details>
    </div>
    <div v-show="tab === 'data'">
    <details class="card d4sec" open data-testid="sec-data"><summary><b>{{ locale === 'ar' ? 'البيانات التفصيلية' : 'Full details' }}</b><span class="d4arr">▾</span></summary>
      <div class="egrid">
      <div class="card" data-testid="grp-job"><b>{{ locale === 'ar' ? 'العمل والراتب' : 'Job & salary' }}</b><div v-for="k in grpJob" :key="k" class="dr"><div class="l">{{ t('f.' + k) }}</div><div class="l" style="font-weight:600">{{ val(k) }}</div></div></div>
      <div class="card" data-testid="grp-personal"><b>{{ locale === 'ar' ? 'البيانات الشخصية' : 'Personal' }}</b><div v-for="k in grpPersonal" :key="k" class="dr"><div class="l">{{ t('f.' + k) }}</div><div class="l" style="font-weight:600">{{ val(k) }}</div></div></div>
      <div class="card" data-testid="grp-ids"><b>{{ locale === 'ar' ? 'الأوراق والإقامة' : 'IDs & residence' }}</b><div v-for="k in grpIds" :key="k" class="dr"><div class="l">{{ t('f.' + k) }}</div><div class="l" style="font-weight:600" :class="expFields.some(field => field === k) && expCls(data[k]) ? 'exp-' + expCls(data[k]) : ''">{{ val(k) }}</div></div></div>
      </div>
    </details>
    </div>
    <div v-show="tab === 'pay'">
    <details class="card d4sec" open data-testid="bank-card"><summary><b>{{ t('emp.bankTitle') }}</b><span class="d4arr">▾</span></summary>
      <div class="dr" style="margin-top:8px"><div class="l">{{ t('bank.iban') }}</div><div class="ltr" data-testid="bank-iban" :style="!data.bank?.iban && !data.bank?.payroll_card ? 'color:#B3392F' : ''">{{ data.bank?.iban || t('emp.nofile') }}</div></div>
      <div class="dr"><div class="l">{{ t('bank.swift') }}</div><div class="ltr" data-testid="bank-swift">{{ data.bank?.swift || t('emp.nofile') }}</div></div>
      <div class="dr"><div class="l">{{ t('bank.payroll_card') }}</div><div class="ltr" data-testid="bank-cardno" :style="!data.bank?.iban && !data.bank?.payroll_card ? 'color:#B3392F' : ''">{{ data.bank?.payroll_card || t('emp.nofile') }}</div></div>
      <div v-if="data.bank?.source_month" class="dr"><div class="l">{{ t('bank.source_month') }}</div><div class="ltr" data-testid="bank-src">{{ data.bank.source_month }}</div></div>
      <div v-if="!data.bank?.iban && !data.bank?.payroll_card" class="err" data-testid="bank-missing" style="margin-top:6px">{{ t('emp.bankMissing') }}</div>
      <button v-if="me?.role === 'office' && !bankEdit" class="btn o s" data-testid="bank-edit" style="margin-top:8px" @click="startBank"><UIcon name="i-lucide-pencil" class="ic" />{{ t('form.editbtn') }}</button>
      <div v-if="bankEdit" style="margin-top:8px">
        <label>{{ t('bank.iban') }}</label><input v-model="bankForm.iban" data-testid="bank-f-iban" dir="ltr">
        <label>{{ t('bank.swift') }}</label><input v-model="bankForm.swift" data-testid="bank-f-swift" dir="ltr">
        <label>{{ t('bank.payroll_card') }}</label><input v-model="bankForm.payroll_card" data-testid="bank-f-card" dir="ltr">
        <div class="row" style="margin-top:8px"><button class="btn s" data-testid="bank-save" @click="saveBank">{{ t('form.save') }}</button><button class="btn o s" data-testid="bank-cancel" @click="bankEdit = false">{{ t('form.cancel') }}</button></div>
        <div v-if="bankMsg" class="err" data-testid="bank-err">{{ bankMsg }}</div>
      </div>
    </details>
    </div>
    <div v-show="tab === 'letters'">
    <details class="card d4sec" open data-testid="reqs"><summary><b>{{ locale === 'ar' ? 'الطلبات' : 'Requests' }}</b><span class="d4arr">▾</span></summary>
      <div class="row" style="justify-content:flex-end;margin-top:8px"><NuxtLink v-if="me?.role === 'office' || me?.role === 'manager'" :to="`/${locale}/requests/new?emp=${route.params.fileNo}`" class="btn s" data-testid="new-req">{{ locale === 'ar' ? 'طلب جديد' : 'New request' }}</NuxtLink></div>
      <table v-if="(reqs?.rows || []).length" style="margin-top:8px"><tbody><tr v-for="r in (reqs?.rows || [])" :key="r.id" data-testid="req-row"><td><NuxtLink :to="`/${locale}/requests/${r.id}`" data-testid="req-open">{{ r.ref_no || ('#' + r.id) }}</NuxtLink></td><td>{{ r.employee_name }}</td><td>{{ typeLabel(r.type, locale) }}</td><td>{{ r.approval ? aprLabel(r.approval) : t('letters.st_' + r.status) }}</td><td dir="ltr">{{ r.created_at ? fmtD(String(r.created_at).slice(0, 10)) : '' }}</td></tr></tbody></table>
      <div v-else class="sub" data-testid="req-none" style="margin-top:8px">{{ locale === 'ar' ? 'لا توجد طلبات' : 'No requests yet' }}</div>
    </details>
    </div>
    </template>
    <template v-else>
    <div class="egrid">
      <div class="card" data-testid="grp-job"><b>{{ locale === 'ar' ? 'العمل والراتب' : 'Job & salary' }}</b><div v-for="k in grpJob" :key="k" class="dr"><div class="l">{{ t('f.' + k) }}</div><div class="l" style="font-weight:600">{{ val(k) }}</div></div></div>
      <div class="card" data-testid="grp-personal"><b>{{ locale === 'ar' ? 'البيانات الشخصية' : 'Personal' }}</b><div v-for="k in grpPersonal" :key="k" class="dr"><div class="l">{{ t('f.' + k) }}</div><div class="l" style="font-weight:600">{{ val(k) }}</div></div></div>
      <div class="card" data-testid="grp-ids"><b>{{ locale === 'ar' ? 'الأوراق والإقامة' : 'IDs & residence' }}</b><div v-for="k in grpIds" :key="k" class="dr"><div class="l">{{ t('f.' + k) }}</div><div class="l" style="font-weight:600" :class="expFields.some(field => field === k) && expCls(data[k]) ? 'exp-' + expCls(data[k]) : ''">{{ val(k) }}</div></div></div>
    </div>
    <div class="card" data-testid="bank-card"><b>{{ t('emp.bankTitle') }}</b>
      <div class="dr" style="margin-top:8px"><div class="l">{{ t('bank.iban') }}</div><div class="ltr" data-testid="bank-iban" :style="!data.bank?.iban && !data.bank?.payroll_card ? 'color:#B3392F' : ''">{{ data.bank?.iban || t('emp.nofile') }}</div></div>
      <div class="dr"><div class="l">{{ t('bank.swift') }}</div><div class="ltr" data-testid="bank-swift">{{ data.bank?.swift || t('emp.nofile') }}</div></div>
      <div class="dr"><div class="l">{{ t('bank.payroll_card') }}</div><div class="ltr" data-testid="bank-cardno" :style="!data.bank?.iban && !data.bank?.payroll_card ? 'color:#B3392F' : ''">{{ data.bank?.payroll_card || t('emp.nofile') }}</div></div>
      <div v-if="data.bank?.source_month" class="dr"><div class="l">{{ t('bank.source_month') }}</div><div class="ltr" data-testid="bank-src">{{ data.bank.source_month }}</div></div>
      <div v-if="!data.bank?.iban && !data.bank?.payroll_card" class="err" data-testid="bank-missing" style="margin-top:6px">{{ t('emp.bankMissing') }}</div>
      <button v-if="me?.role === 'office' && !bankEdit" class="btn o s" data-testid="bank-edit" style="margin-top:8px" @click="startBank"><UIcon name="i-lucide-pencil" class="ic" />{{ t('form.editbtn') }}</button>
      <div v-if="bankEdit" style="margin-top:8px">
        <label>{{ t('bank.iban') }}</label><input v-model="bankForm.iban" data-testid="bank-f-iban" dir="ltr">
        <label>{{ t('bank.swift') }}</label><input v-model="bankForm.swift" data-testid="bank-f-swift" dir="ltr">
        <label>{{ t('bank.payroll_card') }}</label><input v-model="bankForm.payroll_card" data-testid="bank-f-card" dir="ltr">
        <div class="row" style="margin-top:8px"><button class="btn s" data-testid="bank-save" @click="saveBank">{{ t('form.save') }}</button><button class="btn o s" data-testid="bank-cancel" @click="bankEdit = false">{{ t('form.cancel') }}</button></div>
        <div v-if="bankMsg" class="err" data-testid="bank-err">{{ bankMsg }}</div>
      </div>
    </div>
    <div class="card" data-testid="doc-card"><b>{{ t('emp.docsTitle') }}</b>
      <div class="row" style="flex-wrap:wrap;gap:14px;margin-top:10px;align-items:flex-start">
        <div v-for="k in docKinds" :key="k" style="width:180px" :data-testid="'doc-' + k">
          <div class="sub" style="font-weight:700">{{ t('doc.' + k) }}</div>
          <div v-if="docMap[k] && docPages[k] > 1" class="sub" dir="ltr" :data-testid="'doc-pages-' + k"><a v-for="p in docPages[k]" :key="p" :href="`/api/employees/${route.params.fileNo}/documents/${k}?p=${p}`" target="_blank" style="margin-inline-end:6px" :data-testid="'doc-page-' + k + '-' + p">{{ p }}</a></div>
          <a v-if="docMap[k]" :href="`/api/employees/${route.params.fileNo}/documents/${k}?t=${docMap[k]}`" target="_blank" :data-testid="'doc-open-' + k"><img v-if="docMime[k] !== 'application/pdf'" :src="`/api/employees/${route.params.fileNo}/documents/${k}?t=${docMap[k]}`" data-testid="doc-img" style="width:180px;max-height:120px;object-fit:cover;border-radius:8px;border:1px solid var(--border);cursor:zoom-in" alt=""><span v-else data-testid="doc-pdf" style="display:flex;flex-direction:column;align-items:center;justify-content:center;gap:4px;width:180px;height:120px;border:1px solid var(--border);border-radius:8px;color:var(--muted);font-size:12px"><UIcon name="i-lucide-file-text" style="width:32px;height:32px" />PDF</span></a>
          <div v-else class="sub" data-testid="doc-none" style="border:1px dashed var(--border);border-radius:8px;height:60px;display:flex;align-items:center;justify-content:center">{{ t('emp.noCard') }}</div>
          <label v-if="me?.role === 'office' || me?.role === 'manager'" class="btn o s" style="margin-top:6px" :data-testid="'doc-upload-' + k">{{ docMap[k] ? t('emp.replaceCard') : t('emp.uploadCard') }}<input type="file" :accept="k === 'photo' ? 'image/jpeg,image/png' : 'image/jpeg,image/png,application/pdf,.pdf'" style="display:none" @change="(e) => upload(e, k)" /></label>
          <button v-if="docMap[k] && me?.role === 'office'" class="btn d s" style="margin-top:6px" :data-testid="'doc-del-' + k" @click="delDoc(k)">{{ t('emp.del') }}</button>
        </div>
      </div>
      <div v-if="docMsg" class="err" data-testid="doc-err">{{ docMsg }}</div></div>
    <MedicalMail :items="data.medical_mail || []" :file-no="String(route.params.fileNo)" />
    <div class="card" data-testid="reqs"><div class="row" style="justify-content:space-between;align-items:center"><b>{{ locale === 'ar' ? 'الطلبات' : 'Requests' }}</b><NuxtLink v-if="me?.role === 'office' || me?.role === 'manager'" :to="`/${locale}/requests/new?emp=${route.params.fileNo}`" class="btn s" data-testid="new-req">{{ locale === 'ar' ? 'طلب جديد' : 'New request' }}</NuxtLink></div>
      <table v-if="(reqs?.rows || []).length" style="margin-top:8px"><tbody><tr v-for="r in (reqs?.rows || [])" :key="r.id" data-testid="req-row"><td><NuxtLink :to="`/${locale}/requests/${r.id}`" data-testid="req-open">{{ r.ref_no || ('#' + r.id) }}</NuxtLink></td><td>{{ r.employee_name }}</td><td>{{ typeLabel(r.type, locale) }}</td><td>{{ r.approval ? aprLabel(r.approval) : t('letters.st_' + r.status) }}</td><td dir="ltr">{{ r.created_at ? fmtD(String(r.created_at).slice(0, 10)) : '' }}</td></tr></tbody></table>
      <div v-else class="sub" data-testid="req-none" style="margin-top:8px">{{ locale === 'ar' ? 'لا توجد طلبات' : 'No requests yet' }}</div></div>
    <div v-if="(data.salary_history || []).length" class="card" data-testid="sal-hist-card"><b>{{ t('emp.salaryHistory') }}</b><table style="margin-top:6px"><tbody><tr v-for="(h, i) in data.salary_history" :key="i" data-testid="sal-hist-row"><td dir="ltr">{{ fmtD(String(h.effective_from).slice(0, 10)) }}</td><td dir="ltr">{{ h.basic_salary }}</td><td dir="ltr" style="font-weight:700">{{ h.total_salary }}</td><td>{{ h.reason }}</td></tr></tbody></table></div>
    <details class="card" open data-testid="emp-emails"><summary><b>{{ t('emp.emailsTitle') }}</b></summary>
      <table v-if="(data.emails || []).length" style="margin-top:8px"><tbody><tr v-for="(e, i) in data.emails" :key="i" data-testid="email-row"><td dir="ltr">{{ String(e.at || '').slice(0, 16) }}</td><td dir="ltr">{{ e.to_addr }}</td><td>{{ e.subject }}</td></tr></tbody></table>
      <div v-else class="sub" data-testid="emails-none" style="margin-top:8px">{{ locale === 'ar' ? 'لا توجد رسائل مرسلة' : 'No emails sent' }}</div></details>
    </template>
    <EmployeeForm v-if="edit" :initial="data" @saved="saved" @close="edit = false" />
  </div>
  <div v-else data-testid="not-found"><div class="top"><div><h1>{{ t('emp.notFound') }}</h1><div class="sub">{{ error?.statusCode === 404 ? route.params.fileNo : '' }}</div></div></div>
    <NuxtLink :to="localePath('/employees')" class="btn o" data-testid="back"><UIcon name="i-lucide-arrow-left" class="ic" />{{ t('emp.back') }}</NuxtLink></div>
</template>
