<script setup lang="ts">
import { splitPages, letterOverflows } from '../../../shared/pagesplit'
import { fitCells } from '../../../shared/fitcells'
import { BASE_PX, FONT_FAMILIES, FONT_MIN, FONT_MAX, fontCss, sameFont, type FontPref } from '../../../shared/fonts'
import { typeLabel, isCert, isForm, isSalary, isReq, isEmp, normalizeLetterHtml } from '../../../shared/letters'
import { withManagerSignature } from '../../../shared/signature'
import { formCss } from '../../../shared/forms'
const formStyle = formCss('.ed .tiptap')
const { t, locale } = useI18n(); const localePath = useLocalePath(); const route = useRoute()
const { data: me } = useNuxtData('me')
const { data: l, refresh } = await useFetch<any>(`/api/letters/${route.params.id}`, { headers: useRequestHeaders(['cookie']) })
const html = ref(l.value?.body_html || ''); const dir = ref<'rtl' | 'ltr'>(l.value?.body_dir || 'ltr')
// Manager signature overlay: present only when the API says he approved; never part of the editable/saved html.
const displayHtml = computed(() => withManagerSignature(normalizeLetterHtml(html.value), l.value?.manager_signature))
const onHtml = (v: string) => { html.value = v.replace(/<img\b[^>]*class="[^"]*mgrsig[^"]*"[^>]*>/gi, '') }
const z = ref(1); const uz = ref(1); const zz = computed(() => z.value * uz.value); const ready = ref(false); onMounted(() => { const f = () => { z.value = Math.min(1, (window.innerWidth - 24) / 794); setTimeout(() => fitCells(document), 120) }; f(); ready.value = true; setTimeout(() => fitCells(document), 450); window.addEventListener('resize', f) })
watch(html, () => setTimeout(() => fitCells(document), 120))
const msg = ref(''); const busy = ref(false); const showVoid = ref(false); const showDel = ref(false); const reason = ref('')
const LH = { top: '/api/letterhead/top', foot: '/api/letterhead/foot' }
const closed = computed(() => ['rejected', 'cancelled'].includes(l.value?.approval))
const canEdit = computed(() => me.value?.role === 'office' && l.value?.status === 'draft' && !closed.value && l.value?.approval !== 'submitted')
const isRq = computed(() => isReq(l.value?.type))
const officeOpen = computed(() => me.value?.role === 'office' && l.value?.status === 'draft' && !closed.value)
const mgrOpen = computed(() => me.value?.role === 'manager' && l.value?.status === 'draft' && l.value?.approval === 'submitted')
const confirmFinal = ref(false); const rvReason = ref(''); const rvErr = ref('')
const { data: events, refresh: refEv } = await useFetch<any[]>(() => `/api/letters/${route.params.id}/events`, { headers: useRequestHeaders(['cookie']) })
async function act(path: string, body?: any) { busy.value = true; rvErr.value = ''; try { await $fetch(`/api/letters/${route.params.id}/${path}`, { method: 'POST', body }); await refresh(); await refEv(); if (l.value) html.value = l.value.body_html; confirmFinal.value = false; rvReason.value = '' } catch (e: any) { rvErr.value = e?.data?.statusMessage === 'passport_expired' ? (e?.data?.message || t('letters.ppExpired')) : e?.data?.statusMessage === 'reason_required' ? (locale.value === 'ar' ? 'السبب مطلوب' : 'A reason is required') : t('form.error') } finally { busy.value = false } }
const apTxt = (a: string) => ({ submitted: locale.value === 'ar' ? 'بانتظار المدير' : 'Awaiting manager', returned: locale.value === 'ar' ? 'مرجع للتعديل' : 'Returned for edit', rejected: locale.value === 'ar' ? 'مرفوض' : 'Rejected', cancelled: locale.value === 'ar' ? 'ملغى (قبل الاعتماد)' : 'Cancelled' } as any)[a] || ''
const evTxt = (a: string) => ({ submit: locale.value === 'ar' ? 'أُرسل للمدير' : 'Sent to manager', resubmit: locale.value === 'ar' ? 'أُعيد إرساله' : 'Resubmitted', approve: locale.value === 'ar' ? 'اعتمده المدير' : 'Approved by manager', office_final: locale.value === 'ar' ? 'اعتماد نهائي من المكتب' : 'Final approval by the office', reject: locale.value === 'ar' ? 'رفضه المدير' : 'Rejected by manager', return: locale.value === 'ar' ? 'أعاده المدير للتعديل' : 'Returned by manager', cancel: locale.value === 'ar' ? 'ألغاه المكتب' : 'Cancelled by the office' } as any)[a] || a
const fmtD = (s: string | null) => { const d = new Date(new Date(s || Date.now()).toLocaleString('en-US', { timeZone: 'Asia/Dubai' })); const p = (n: number) => String(n).padStart(2, '0'); return `${p(d.getDate())}/${p(d.getMonth() + 1)}/${d.getFullYear()}` }
const { data: qrDef } = await useFetch<any>('/api/settings/qr', { headers: useRequestHeaders(['cookie']) })
// QR is always the last thing at the bottom: a saved negative y (old top positions) is ignored.
const qr0 = () => { const q = l.value?.detail?.qr || { w: Number(qrDef.value?.w) || 25, x: Number(qrDef.value?.x) || 0, y: Number(qrDef.value?.y) || 0 }; return { ...q, y: 0 } }
const qrS = ref<{ w: number, x: number, y: number }>({ ...qr0() })
const qrMoved = computed(() => JSON.stringify(qrS.value) !== JSON.stringify(qr0()))
const qadj = (dw: number, dx: number, dy: number, reset = false) => { qrS.value = reset ? { ...qr0() } : { w: Math.max(10, Math.min(80, qrS.value.w + dw)), x: +(qrS.value.x + dx).toFixed(1), y: Math.max(0, +(qrS.value.y + dy).toFixed(1)) } }
const QR_POS = [[0, 0], [-70, 0], [70, 0]]
const QR_POS_AR = ['أسفل الوسط', 'أسفل اليسار', 'أسفل اليمين']
const QR_POS_EN = ['Bottom center', 'Bottom left', 'Bottom right']
const qrPosIdx = computed(() => { const i = QR_POS.findIndex(p => Math.abs((p[0] ?? 0) - qrS.value.x) < 1 && Math.abs((p[1] ?? 0) - qrS.value.y) < 1); return i })
const qrPosSet = (i: number) => { const p = QR_POS[i]; if (p) qrS.value = { w: qrS.value.w, x: p[0] ?? 0, y: p[1] ?? 0 } }
async function qrSaveDef() { busy.value = true; try { await $fetch('/api/settings/qr', { method: 'POST', body: qrS.value }); msg.value = t('letters.saved'); return true } catch { msg.value = t('form.error'); return false } finally { busy.value = false } }
const qrPh = 'data:image/svg+xml;utf8,' + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 29 29"><rect width="29" height="29" fill="#fff"/><g fill="#bbb"><rect x="1" y="1" width="8" height="8"/><rect x="20" y="1" width="8" height="8"/><rect x="1" y="20" width="8" height="8"/><rect x="12" y="12" width="6" height="6"/></g></svg>')
const qrStyle = computed(() => ({ width: qrS.value.w + 'mm', transform: `translate(${qrS.value.x}mm,${qrS.value.y}mm)` }))
const font0 = (): FontPref => l.value?.detail?.font || l.value?.font_default || { size: BASE_PX, family: null }
const fontS = ref<FontPref>({ ...font0() })
const fontOn = computed(() => !isForm(l.value?.type))
const fontStyle = computed(() => fontCss(fontS.value))
const fontChanged = computed(() => !sameFont(fontS.value, font0()))
const fadj = (d: number) => { fontS.value = { ...fontS.value, size: Math.max(FONT_MIN, Math.min(FONT_MAX, +(fontS.value.size + d).toFixed(1))) } }
const fset = (fam: string) => { fontS.value = { ...fontS.value, family: fam || null } }
async function fontReset() { busy.value = true; try { await $fetch('/api/type-styles/reset', { method: 'POST', body: { type: l.value.type } }); fontS.value = { size: BASE_PX, family: null }; await $fetch(`/api/letters/${route.params.id}`, { method: 'PUT', body: { body_html: html.value, body_dir: dir.value, font: { size: BASE_PX, family: null } } }); await refresh(); fontS.value = { size: BASE_PX, family: null }; msg.value = t('letters.saved') } finally { busy.value = false } }
const dirty = computed(() => fontChanged.value || html.value !== l.value?.body_html || dir.value !== l.value?.body_dir || qrMoved.value || fit.value !== (Number(l.value?.detail?.fit) || 0) || pages.value !== (l.value?.detail?.pages === 2 ? 2 : 1))

// Long-letter guard: tighten spacing first (never the font size), then warn and offer a two-page letter.
const fit = ref<number>(Number(l.value?.detail?.fit) || 0); const pages = ref<1 | 2>(l.value?.detail?.pages === 2 ? 2 : 1); const over = ref(false)
// Render-time spacing tier: issued/manager previews auto-tighten so the
// letter stays one page after approval adds the verify note, red line,
// signature and real QR. Never saved back, font size never changes.
const renderFit = ref<number>(fit.value)
const a4 = ref<HTMLElement | null>(null); const flow = ref<HTMLElement | null>(null); const pgs = ref<HTMLElement | null>(null)
const guardable = computed(() => canEdit.value && !isForm(l.value?.type) && l.value?.type !== 'x')
const twoOk = computed(() => !isForm(l.value?.type) && l.value?.type !== 'exp')
async function measure() {
  if (!a4.value || !flow.value || isForm(l.value?.type) || l.value?.type === 'x') { over.value = false; return }
  if (pages.value === 2) {
    // Editable two-page letter: the tall editor is the only render (no
    // duplicate split preview); overflow = spilling past page 2's tail.
    if (canEdit.value) { renderFit.value = 0; await nextTick(); pgInfo.value = { pages: 2, overflow: letterOverflows(flow.value!) } }
    over.value = false; return
  }
  const A = a4.value!.getBoundingClientRect(), r = A.height / 297
  // A draft certificate gains the verify note (+ red line) only when
  // issued; reserve that height now so draft, manager and issued agree.
  const reserve = isCert(l.value.type) && l.value.status === 'draft' ? (isSalary(l.value.type) || isEmp(l.value.type) ? 20 : 15) * r : 0
  for (const lv of [0, 1, 2]) {
    renderFit.value = lv; await nextTick()
    if (l.value.type === 'exp') {
      const lim = Math.min(a4.value!.querySelector('.lf')!.getBoundingClientRect().top - A.top - 2 * r, 184 * r)
      over.value = flow.value!.querySelector('.ed')!.getBoundingClientRect().bottom - A.top > lim
    } else over.value = letterOverflows(flow.value!, reserve)
    if (!over.value) break
  }
  if (guardable.value) fit.value = renderFit.value
  else over.value = false
}
watch([html, pages, fontStyle], () => { nextTick(measure) }, { flush: 'post' })
function setPages(n: 1 | 2) { pages.value = n; if (n === 2) { fit.value = 0; over.value = false } else nextTick(measure) }
const VN_EN = 'To verify this certificate, scan the QR code or open the verification page and enter the reference number shown below the QR code. Any change to the text cancels its validity unless certified by the office.'
const VN_AR = 'للتحقق من صحة هذه الشهادة، امسح رمز الاستجابة السريعة أو افتح صفحة التحقق وأدخل رقم المرجع الموضح أسفل رمز الاستجابة السريعة. أي تغيير في النص يلغي صلاحيتها ما لم يعتمده المكتب.'
const splitHtml = computed(() => {
  if (pages.value !== 2 || !l.value) return ''
  const L = l.value, cert = isCert(L.type)
  const meta = L.type === 'entry_daily' ? '' : `<div class="meta"><span dir="ltr">${L.status === 'draft' ? '' : fmtD(L.issued_at)}</span><span></span></div>`
  const q = L.qr || qrPh
  const tail = (cert ? `<div class="vn"><div>${VN_EN}</div><div class="vr">${VN_AR}</div></div>` : '') + (isSalary(L.type) || isEmp(L.type) ? '<div class="red" dir="ltr">This certificate is void if altered and valid for 3 months from the issue date.</div>' : '') + `<div class="qrb"><span class="qrwrap" style="width:${qrS.value.w}mm;transform:translate(${qrS.value.x}mm,${qrS.value.y}mm)"><img src="${q}"><span class="qrr" dir="ltr">${L.ref_no ? `<span>${L.ref_no}</span>` : ''}</span></span></div>`
  const pg = (n: number) => `<div class="a4 pg" data-pg="${n}"${n === 2 ? ' style="display:none"' : ''}><img class="lh" src="/api/letterhead/top" alt="">${n === 1 ? meta : ''}<div class="flow" data-host style="${fontStyle.value}"><div class="ed" dir="${dir.value}"><div class="tiptap nodes">${n === 1 ? displayHtml.value : ''}</div></div>${n === 1 ? `<div class="tail">${tail}</div>` : ''}</div><img class="lf" src="/api/letterhead/foot" alt=""></div>`
  return pg(1) + pg(2)
})
const pgInfo = ref({ pages: 1, overflow: false })
let splitting = false
async function runSplit() {
  await nextTick()
  if (splitting || pages.value !== 2 || canEdit.value || !pgs.value?.querySelector('.pg')) return
  splitting = true
  try {
    // Prefer one page: tighten spacing tiers before accepting two pages.
    // A genuinely long letter keeps normal spacing on two pages.
    const setTier = (lv: number) => pgs.value?.querySelectorAll('.flow').forEach(el => { el.classList.remove('t1', 't2'); if (lv) el.classList.add('t' + lv) })
    let done = false
    for (const lv of [0, 1, 2]) {
      setTier(lv); renderFit.value = lv
      pgInfo.value = splitPages(pgs.value)
      if (pgInfo.value.pages === 1) { done = true; break }
    }
    if (!done) { setTier(0); renderFit.value = 0; pgInfo.value = splitPages(pgs.value) }
  } finally { splitting = false }
}
watch(splitHtml, runSplit, { flush: 'post' })
onMounted(() => { setTimeout(() => { measure(); runSplit() }, 400); (document as any).fonts?.ready?.then(() => { measure(); runSplit() }) })
const base = computed(() => (isReq(l.value?.type) ? '/requests' : '/letters'))
async function save() { busy.value = true; msg.value = ''; try { await $fetch(`/api/letters/${route.params.id}`, { method: 'PUT', body: { body_html: html.value, body_dir: dir.value, qr: qrS.value, fit: fit.value, pages: pages.value, ...(fontOn.value ? { font: fontS.value } : {}) } }); await refresh(); fontS.value = { ...font0() }; qrS.value = { ...qr0() }; msg.value = t('letters.saved'); return true } catch { msg.value = t('form.error'); return false } finally { busy.value = false } }
async function issue() { busy.value = true; msg.value = ''; try { if (dirty.value && !(await save())) return; await $fetch(`/api/letters/${route.params.id}/issue`, { method: 'POST' }); await refresh(); html.value = l.value.body_html; msg.value = t('letters.issuedOk') } catch (e: any) { msg.value = e?.data?.statusMessage === 'passport_expired' ? (e?.data?.message || t('letters.ppExpired')) : t('form.error') } finally { busy.value = false } }
const isManual = computed(() => l.value?.type === 'manual_en' || l.value?.type === 'manual_ar')
const tplName = ref(''); const tplMsg = ref('')
async function copyL() { busy.value = true; msg.value = ''; try { const r = await $fetch<any>(`/api/letters/${route.params.id}/copy`, { method: 'POST' }); await navigateTo(localePath(base.value + '/' + r.id)) } catch { msg.value = t('form.error') } finally { busy.value = false } }
async function saveTpl() { if (!tplName.value.trim()) return; busy.value = true; try { await $fetch('/api/templates', { method: 'POST', body: { name: tplName.value.trim(), type: l.value.type, body_html: html.value, body_dir: dir.value } }); tplName.value = ''; tplMsg.value = t('letters.saved') } catch { tplMsg.value = t('form.error') } finally { busy.value = false } }
async function doVoid() { if (!reason.value.trim()) return; busy.value = true; try { await $fetch(`/api/letters/${route.params.id}/void`, { method: 'POST', body: { reason: reason.value } }); showVoid.value = false; await refresh() } finally { busy.value = false } }
async function doDel() { busy.value = true; try { await $fetch(`/api/letters/${route.params.id}/delete`, { method: 'POST' }); await navigateTo(locale.value === 'ar' ? '/ar/letters' : '/en/letters') } catch { msg.value = 'cannot_delete' } finally { busy.value = false; showDel.value = false } }
</script>
<template>
  <div v-if="l" :class="{ 'mgr-first': me?.role === 'manager' }"><component :is="'style'">{{ formStyle }}</component>
    <div class="top mgr-head"><div><h1><UIcon name="i-lucide-file-text" class="ic" />{{ typeLabel(l.type, locale) }}</h1>
      <div class="sub"><span class="tag" :class="l.status === 'issued' ? 't-ok' : l.status === 'voided' ? 't-bad' : 't-warn'" data-testid="status">{{ t('letters.st_' + l.status) }}</span> {{ l.employee_name }} - {{ l.employee_file_no }} <span v-if="/^T/i.test(l.employee_file_no || '')" class="tag t-warn" data-testid="test-badge">TEST</span> <b v-if="l.ref_no" dir="ltr" data-testid="ref">{{ l.ref_no }}</b><span v-if="l.status === 'voided' && l.void_reason" data-testid="void-info"> - {{ l.void_reason }}<template v-if="l.voided_by"> ({{ l.voided_by }})</template></span></div></div>
      <div class="row">
        <NuxtLink :to="localePath(base)" class="btn o">{{ t('letters.back') }}</NuxtLink>
        <template v-if="canEdit"><button class="btn o" data-testid="save" :disabled="busy || !dirty" @click="save">{{ t('letters.save') }}</button><button v-if="isRq" class="btn o" data-testid="send-manager" :disabled="busy || dirty" @click="act('submit')"><UIcon name="i-lucide-send" class="ic" />{{ locale === 'ar' ? 'إرسال للمدير' : 'Send to manager' }}</button></template>
        <template v-if="officeOpen && !isRq"><button class="btn" data-testid="issue" :disabled="busy || (pages === 2 && pgInfo.overflow)" @click="issue"><UIcon name="i-lucide-badge-check" class="ic" />{{ t('letters.issue') }}</button></template>
        <template v-if="officeOpen && isRq"><button v-if="!confirmFinal" class="btn" data-testid="issue" :disabled="busy || dirty || (pages === 2 && pgInfo.overflow)" @click="confirmFinal = true"><UIcon name="i-lucide-badge-check" class="ic" />{{ locale === 'ar' ? 'اعتماد نهائي' : 'Approve as final' }}</button>
          <template v-else><button class="btn" data-testid="issue-confirm" :disabled="busy" @click="issue">{{ locale === 'ar' ? 'تأكيد الاعتماد' : 'Confirm final approval' }}</button><button class="btn o" @click="confirmFinal = false">{{ locale === 'ar' ? 'رجوع' : 'Back' }}</button></template>
          <button class="btn o" data-testid="cancel-req" :disabled="busy" @click="act('cancel')">{{ locale === 'ar' ? 'إلغاء الطلب' : 'Cancel request' }}</button></template>
        <template v-if="l.status !== 'draft'"><a class="btn" data-testid="pdf" :href="`/api/letters/${l.id}/pdf`" target="_blank"><UIcon name="i-lucide-download" class="ic" />PDF</a></template>
        <button v-if="me?.role === 'office' && l.status === 'issued'" class="btn d" data-testid="void" @click="showVoid = true">{{ t('letters.void') }}</button>
        <button v-if="me?.role === 'office'" class="btn o" data-testid="copy" :disabled="busy" @click="copyL"><UIcon name="i-lucide-copy" class="ic" />{{ t('letters.copy') }}</button>
        <button v-if="me?.role === 'office' && l.status === 'draft' && l.approval !== 'approved'" class="btn d" data-testid="del" @click="showDel = true">{{ t('letters.del') }}</button>
      </div></div>
    <div v-if="msg" class="note" data-testid="msg">{{ msg }}</div>
    <div v-if="l.approval" class="note" data-testid="approval">{{ apTxt(l.approval) }}</div>
    <div v-if="mgrOpen" class="card" data-testid="mgr-box"><div class="row" style="gap:8px;align-items:end"><button class="btn" data-testid="mgr-approve" :disabled="busy" @click="act('review', { action: 'approve' })">{{ locale === 'ar' ? 'اعتماد' : 'Approve' }}</button>
      <input v-model="rvReason" data-testid="mgr-reason" :placeholder="locale === 'ar' ? 'السبب (اختياري)' : 'Reason (optional)'" style="min-width:260px">
      <button class="btn o" data-testid="mgr-return" :disabled="busy" @click="act('review', { action: 'return', reason: rvReason })">{{ locale === 'ar' ? 'إرجاع للتعديل' : 'Return for edit' }}</button><button class="btn d" data-testid="mgr-reject" :disabled="busy" @click="act('review', { action: 'reject', reason: rvReason })">{{ locale === 'ar' ? 'رفض' : 'Reject' }}</button></div></div>
    <div v-if="rvErr" class="err" data-testid="rv-err">{{ rvErr }}</div>
    <div v-if="events?.length" class="card" data-testid="history"><strong>{{ locale === 'ar' ? 'سجل الطلب' : 'Request history' }}</strong><div v-for="(e, i) in events" :key="i" class="sub" data-testid="hist-row">{{ evTxt(e.action) }} · {{ e.username }} · <span dir="ltr">{{ String(e.at).slice(0, 16).replace('T', ' ') }}</span><span v-if="e.reason"> · {{ e.reason }}</span></div></div>
    <div v-if="l.edited_manually" class="sub" data-testid="edited-flag">{{ t('letters.edited') }}</div>
    <div v-if="canEdit && isManual" class="row qrbar" data-testid="tplbar"><UIcon name="i-lucide-file-stack" class="ic" /><span class="sub">{{ locale === 'ar' ? 'حفظ هذا النص كقالب' : 'Save this wording as a template' }}</span><input v-model="tplName" data-testid="tpl-name" style="width:200px" :placeholder="locale === 'ar' ? 'اسم القالب' : 'Template name'"><button type="button" class="btn o s" data-testid="tpl-save" :disabled="busy || !tplName.trim()" @click="saveTpl">{{ t('letters.save') }}</button><span v-if="tplMsg" class="sub" data-testid="tpl-msg">{{ tplMsg }}</span></div>
    <div v-if="canEdit && fontOn" class="row qrbar" data-testid="fontbar"><UIcon name="i-lucide-a-large-small" class="ic" /><span class="sub">{{ locale === 'ar' ? 'الخط: الحجم والنوع (آخر اختيار يصبح الافتراضي لهذا النوع)' : 'Font: size and family (your last choice becomes the default for this type)' }}</span><button type="button" class="btn o s" data-testid="font-smaller" @click="fadj(-0.5)">A−</button><b dir="ltr" data-testid="font-size">{{ fontS.size }}px</b><button type="button" class="btn o s" data-testid="font-bigger" @click="fadj(0.5)">A+</button><select data-testid="font-family" :value="fontS.family || ''" @change="(e: any) => fset(e.target.value)"><option value="">{{ locale === 'ar' ? 'الخط المعتمد' : 'Approved font' }}</option><option v-for="f in FONT_FAMILIES" :key="f" :value="f">{{ f }}</option></select><button type="button" class="btn o s" data-testid="font-reset" @click="fontReset">{{ locale === 'ar' ? 'رجوع للخط المعتمد (14.5)' : 'Reset to approved (14.5)' }}</button></div>
    <div v-if="canEdit && l.type !== 'x'" class="row qrbar" data-testid="qrbar"><UIcon name="i-lucide-qr-code" class="ic" /><span class="sub">{{ locale === 'ar' ? 'الـQR: الحجم والمكان' : 'QR: size and position' }}</span><button type="button" class="btn o s" data-testid="qr-smaller" @click="qadj(-2, 0, 0)">−</button><button type="button" class="btn o s" data-testid="qr-bigger" @click="qadj(2, 0, 0)">+</button><button type="button" class="btn o s" data-testid="qr-left" @click="qadj(0, -2, 0)">←</button><button type="button" class="btn o s" data-testid="qr-right" @click="qadj(0, 2, 0)">→</button><button type="button" class="btn o s" data-testid="qr-up" @click="qadj(0, 0, -2)">↑</button><button type="button" class="btn o s" data-testid="qr-down" @click="qadj(0, 0, 2)">↓</button><button type="button" class="btn o s" data-testid="qr-reset" @click="qadj(0, 0, 0, true)">⟲</button><select data-testid="qr-pos" :value="qrPosIdx" @change="(e: any) => qrPosSet(Number(e.target.value))"><option value="-1" disabled>{{ locale === 'ar' ? 'مكان مخصص' : 'Custom position' }}</option><option v-for="(p, i) in QR_POS" :key="i" :value="i">{{ (locale === 'ar' ? QR_POS_AR : QR_POS_EN)[i] }}</option></select><button type="button" class="btn o s" data-testid="qr-def" :disabled="busy" @click="qrSaveDef">{{ locale === 'ar' ? 'حفظ كافتراضي' : 'Save as default' }}</button></div><div v-if="guardable && twoOk" class="row qrbar" data-testid="pagebar"><UIcon name="i-lucide-files" class="ic" /><label class="sub" style="display:flex;gap:6px;align-items:center;margin:0"><input type="checkbox" style="width:auto" data-testid="two-pages" :checked="pages === 2" @change="setPages(($event.target as HTMLInputElement).checked ? 2 : 1)">{{ locale === 'ar' ? 'خطاب من صفحتين (الترويسة في الصفحتين، والـQR والمرجع في الصفحة الأخيرة)' : 'Two-page letter (letterhead on both pages, QR and ref on the last page)' }}</label></div>
    <div v-if="over && guardable" class="sub" style="color:#b42318;font-weight:700;margin:6px 0" data-testid="overflow-warn">{{ locale === 'ar' ? 'النص أطول من الصفحة حتى بعد تقليل المسافات (الخط لم يتغير). قلّل النص أو فعّل «خطاب من صفحتين».' : 'The text is longer than the page even after tightening the spacing (the font size is unchanged). Shorten the text' + (twoOk ? ' or tick "Two-page letter".' : '.') }}</div>
    <div v-else-if="pages === 2 && pgInfo.overflow && canEdit" class="sub" style="color:#b42318;font-weight:700;margin:6px 0" data-testid="overflow2-warn">{{ locale === 'ar' ? 'النص أطول من صفحتين. قلّل النص ليصدر الخطاب.' : 'The text is longer than two pages. Shorten it to issue the letter.' }}</div>
    <div v-else-if="renderFit > 0 && guardable" class="sub" data-testid="fit-note">{{ locale === 'ar' ? 'تم تقليل المسافات تلقائيًا لتناسب الصفحة (الخط كما هو).' : 'Spacing was tightened automatically to fit the page (font size unchanged).' }}</div>
    <div class="pvtbar mgr-pvt" data-testid="pv-toolbar"><button type="button" class="btn o s" data-testid="pv-zoom-out" aria-label="-" @click="uz = Math.max(0.4, +(uz - 0.1).toFixed(2))"><UIcon name="i-lucide-zoom-out" class="ic" /></button><b dir="ltr" data-testid="pv-zoom">{{ Math.round(zz * 100) }}%</b><button type="button" class="btn o s" data-testid="pv-zoom-in" aria-label="+" @click="uz = Math.min(2.5, +(uz + 0.1).toFixed(2))"><UIcon name="i-lucide-zoom-in" class="ic" /></button><button type="button" class="btn o s" data-testid="pv-fit" @click="uz = 1">{{ t('letters.pvFit') }}</button><a v-if="l.status !== 'draft'" class="btn o s" data-testid="pv-pdf" :href="'/api/letters/' + l.id + '/pdf'" target="_blank"><UIcon name="i-lucide-download" class="ic" />PDF</a></div>
    <div id="tb-slot" class="tbslot mgr-tb" /><div class="a4wrap mgr-letter" :style="{ '--z': zz, visibility: ready ? 'visible' : 'hidden' }"><div v-if="pages === 1 || canEdit" ref="a4" class="a4" :class="{ tall: pages === 2 }" data-testid="a4">
      <img :src="LH.top" class="lh" alt="">
      <div v-if="!isForm(l.type) && l.type !== 'entry_daily'" class="meta"><span dir="ltr">{{ l.status === 'draft' ? '' : fmtD(l.issued_at) }}</span><span /></div><div v-if="l.status === 'draft'" class="draftmk" data-testid="draft-mark">DRAFT / مسودة</div>
      <div ref="flow" class="flow" :style="fontStyle" :class="[{ exp: l.type === 'exp' }, renderFit ? 't' + renderFit : '']"><LetterEditor :model-value="displayHtml" @update:model-value="onHtml" v-model:dir="dir" :disabled="!canEdit" class="body" :class="{ voidx: l.status === 'voided' }" />
      <div v-if="isCert(l.type) && l.status !== 'draft'" class="vn" data-testid="vnote"><div>To verify this certificate, scan the QR code or open the verification page and enter the reference number shown below the QR code. Any change to the text cancels its validity unless certified by the office.</div><div class="vr">للتحقق من صحة هذه الشهادة، امسح رمز الاستجابة السريعة أو افتح صفحة التحقق وأدخل رقم المرجع الموضح أسفل رمز الاستجابة السريعة. أي تغيير في النص يلغي صلاحيتها ما لم يعتمده المكتب.</div></div><div v-if="(isSalary(l.type) || isEmp(l.type)) && l.status !== 'draft'" class="red" dir="ltr" data-testid="rednote">This certificate is void if altered and valid for 3 months from the issue date.</div><div v-if="l.qr || l.status === 'draft'" class="qrb" :class="{ fq: isForm(l.type) && l.type !== 'leave', fql: l.type === 'leave' }"><span class="qrwrap" :style="qrStyle"><img :src="l.qr || qrPh" alt="QR" :data-testid="l.qr ? 'qr' : 'qr-draft'"><span class="qrr" dir="ltr" data-testid="qr-ref"><span v-if="l.ref_no">{{ l.ref_no }}</span></span></span></div></div>
      <div v-if="l.status === 'voided'" class="wm">CANCELLED / ملغى</div>
      <img :src="LH.foot" class="lf" alt="">
      <template v-if="pages === 2"><img :src="LH.top" class="lh lh2" alt=""><img :src="LH.foot" class="lf lf1" alt=""><div class="pgbrk" data-testid="pgbrk">{{ locale === 'ar' ? 'نهاية الصفحة 1' : 'page 1 ends here' }}</div></template>
    </div>
    <div v-if="pages === 2 && !canEdit" ref="pgs" class="pgs" data-testid="pgs" v-html="splitHtml" />
    </div>
    <div v-if="showDel" class="mask" @click.self="showDel = false"><div class="modal"><h3>{{ t('letters.del') }}</h3><p>{{ t('letters.delConfirm') }}</p><div class="row" style="margin-top:14px"><button class="btn d" data-testid="del-ok" @click="doDel">{{ t('letters.del') }}</button><button class="btn o" @click="showDel = false">{{ t('form.cancel') }}</button></div></div></div>
    <div v-if="showVoid" class="mask" @click.self="showVoid = false"><div class="modal"><h3>{{ t('letters.void') }}</h3><label>{{ t('letters.reason') }}</label><input v-model="reason" data-testid="void-reason"><div class="row" style="margin-top:14px"><button class="btn d" data-testid="void-ok" @click="doVoid">{{ t('letters.void') }}</button><button class="btn o" @click="showVoid = false">{{ t('form.cancel') }}</button></div></div></div>
  </div>
  <div v-else data-testid="nf-title"><div class="top"><div><h1>{{ t('letters.notFound') }}</h1></div><NuxtLink :to="localePath('/letters')" class="btn o" data-testid="back"><UIcon name="i-lucide-arrow-left" class="ic" />{{ t('letters.backList') }}</NuxtLink></div></div>
</template>

<style scoped>
/* Manager opens a request: the paper itself first, full in front of him,
   before any buttons or details (Abdullah, mobile + desktop). Office
   editing order is unchanged. */
.mgr-first{display:flex;flex-direction:column}
.mgr-first>*{order:6}
.mgr-first .mgr-letter{order:1;margin-top:0}
.mgr-first .mgr-pvt{order:2}
.mgr-first [data-testid="mgr-box"]{order:3;margin-top:14px}
.mgr-first [data-testid="rv-err"]{order:4}
.mgr-first .mgr-head{order:5;margin-top:18px}
.mgr-first [data-testid="history"]{order:7}
.mgr-first [data-testid="mgr-box"] .row{display:grid;grid-template-columns:1fr 1fr;gap:10px;align-items:stretch}
.mgr-first [data-testid="mgr-approve"]{grid-column:1/-1}
.mgr-first [data-testid="mgr-box"] .btn{min-height:54px;font-size:16px;border-radius:12px}
.mgr-first [data-testid="mgr-approve"]{font-size:18px}
.mgr-first [data-testid="mgr-reason"]{grid-column:1/-1;min-width:0!important;width:100%;min-height:48px;font-size:16px}
@media(max-width:820px){.mgr-first .mgr-head .row .btn{flex:1 1 40%;min-height:46px}}
</style>
