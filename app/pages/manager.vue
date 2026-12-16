<script setup lang="ts">
// Executive-manager home (role=manager only, enforced by /api/manager/dashboard).
// Abdullah's layout: the pending papers themselves are stacked one after
// another in a single scrolling page (like a PDF file of many documents).
// Each paper is shown first, full and readable, with its own
// approve / return / reject controls directly under it — no list of links
// to open one by one. Summary cards live below the stack.
import { typeLabel, isForm, isCert, isSalary, isEmp, normalizeLetterHtml } from '../../shared/letters'
import { fontCss } from '../../shared/fonts'
import { letterOverflows } from '../../shared/pagesplit'
import { withManagerSignature } from '../../shared/signature'
import { fitCells } from '../../shared/fitcells'
import { formCss } from '../../shared/forms'
// Request forms/papers carry their own layout CSS (stamp inside the signature
// block). Without it the stamp is absolute against the page and lands on the title.
const formStyle = formCss('.ed .tiptap')
const { locale } = useI18n(); const localePath = useLocalePath()
const ar = computed(() => locale.value === 'ar')
const L = (a: string, e: string) => (ar.value ? a : e)
const { data, error, refresh } = await useFetch<any>('/api/manager/dashboard', { headers: useRequestHeaders(['cookie']), key: 'manager-dashboard', getCachedData: () => undefined })
onMounted(() => { if (error.value || !data.value) refresh() })
const today = new Date().toLocaleDateString('en-GB')
const fmtD = (d: string) => d ? d.slice(8, 10) + '/' + d.slice(5, 7) + '/' + d.slice(0, 4) : '—'
const fmtN = (n: any) => Number(n || 0).toLocaleString('en-US', { maximumFractionDigits: 2 })
const actTxt = (a: string) => ({ approve: L('اعتمد', 'Approved'), reject: L('رفض', 'Rejected'), return: L('أعاد للتعديل', 'Returned') } as any)[a] || a
const actCls = (a: string) => a === 'approve' ? 't-ok' : a === 'reject' ? 't-bad' : 't-warn'

// --- The stack of papers -------------------------------------------------
type Paper = { meta: any, detail: any, reason: string, busy: boolean, err: string, done?: boolean, tier?: number }
const papers = ref<Paper[]>([])
const papersLoading = ref(false)
const stackMsg = ref('')
let stackInit = false
async function loadPapers(list: any[]) {
  papersLoading.value = true
  papers.value = await Promise.all(list.map(async (meta) => {
    let detail: any = null
    try { detail = await $fetch<any>('/api/letters/' + meta.id) } catch { /* shown as load error on that paper */ }
    return { meta, detail, reason: '', busy: false, err: detail ? '' : L('تعذر تحميل هذه الورقة', 'Could not load this paper') }
  }))
  papersLoading.value = false
  nextTick(() => setTimeout(() => { fitPapers() }, 150))
}
watch(() => data.value?.approvals?.pending, (list) => {
  if (!list || stackInit) return
  stackInit = true
  loadPapers(list)
}, { immediate: true })
async function decide(p: Paper, action: string) {
  if (p.busy) return
  p.busy = true; p.err = ''
  try {
    await $fetch('/api/letters/' + p.meta.id + '/review', { method: 'POST', body: { action, reason: p.reason || undefined } })
    const who = p.meta.employee_name || ''
    if (action === 'approve') {
      // Show him the signed paper: reload it so his signature is on the stamp.
      try { p.detail = await $fetch<any>('/api/letters/' + p.meta.id) } catch { /* keep the unsigned copy */ }
      p.done = true; nextTick(() => setTimeout(fitPapers, 150))
    } else papers.value = papers.value.filter(x => x.meta.id !== p.meta.id)
    stackMsg.value = (action === 'approve' ? L('تم اعتماد طلب ', 'Approved: ') : action === 'reject' ? L('تم رفض طلب ', 'Rejected: ') : L('تم إرجاع طلب ', 'Returned: ')) + who
    await refresh()
  } catch (e: any) { p.err = e?.data?.statusMessage === 'passport_expired' ? (e?.data?.message || L('جواز السفر منتهي', 'Passport expired')) : L('تعذر تنفيذ القرار، حاول مرة أخرى', 'Could not apply the decision, try again') }
  finally { p.busy = false }
}
// Fit each A4 paper to the screen width (phone first), like a PDF viewer.
const fitZ = ref(1); const uz = ref(1); const zz = computed(() => fitZ.value * uz.value)
onMounted(() => {
  const f = () => { fitZ.value = Math.min(1, (window.innerWidth - 28) / 794) }
  f(); window.addEventListener('resize', f)
})
// The manager must see the FINAL paper: saved letter font, saved QR
// size/position, and the same spacing tier the issued letter will use
// (verify note + red line height reserved while still a draft).
const paperFont = (p: Paper) => fontCss(p.detail?.detail?.font || p.detail?.font_default)
const paperQr = (p: Paper) => { const q = p.detail?.detail?.qr; return q ? { width: q.w + 'mm', transform: `translate(${q.x}mm,0mm)` } : {} }
const fmtDate = (s: string | null) => { if (!s) return ''; const d = new Date(s); const n = (x: number) => String(x).padStart(2, '0'); return `${n(d.getDate())}/${n(d.getMonth() + 1)}/${d.getFullYear()}` }
async function fitPapers() {
  await nextTick()
  for (const p of papers.value) {
    if (!p.detail || isForm(p.detail.type)) continue
    const sec = document.querySelector(`[data-paper-id="${p.meta.id}"]`)
    const flow = sec?.querySelector('.flow') as HTMLElement | null
    const a4 = sec?.querySelector('.a4') as HTMLElement | null
    if (!flow || !a4) continue
    const r = a4.getBoundingClientRect().height / 297
    const reserve = isCert(p.detail.type) && p.detail.status === 'draft' ? (isSalary(p.detail.type) || isEmp(p.detail.type) ? 20 : 15) * r : 0
    for (const lv of [0, 1, 2]) {
      p.tier = lv; await nextTick()
      if (!letterOverflows(flow, reserve)) break
    }
  }
  fitCells(document)
}
const qrPh = 'data:image/svg+xml;utf8,' + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 29 29"><rect width="29" height="29" fill="#fff"/><g fill="#bbb"><rect x="1" y="1" width="8" height="8"/><rect x="20" y="1" width="8" height="8"/><rect x="1" y="20" width="8" height="8"/><rect x="12" y="12" width="6" height="6"/></g></svg>')

const kpis = computed(() => [
  { k: 'pending', cls: data.value?.approvals?.pendingCount ? 'warn' : 'ok', icon: 'clipboard-check', label: L('طلبات بانتظار اعتمادك', 'Awaiting your approval'), v: data.value?.approvals?.pendingCount, to: '/requests' },
  { k: 'employees', cls: '', icon: 'users', label: L('إجمالي الموظفين', 'Total employees'), v: data.value?.employees?.total, to: '/employees' },
  { k: 'onLeave', cls: 'ok', icon: 'plane', label: L('في إجازة', 'On leave'), v: data.value?.employees?.onLeave, to: '/employees?status=leave' },
  { k: 'expired', cls: 'bad', icon: 'file-x', label: L('وثائق منتهية', 'Expired documents'), v: data.value?.documents?.expired, to: '/employees?exp=expired' },
  { k: 'exp30', cls: 'warn', icon: 'alarm-clock', label: L('تنتهي خلال 30 يوم', 'Expiring within 30 days'), v: data.value?.documents?.expiring30, to: '/employees?exp=30' }
])
</script>
<template>
  <div class="mgr"><component :is="'style'">{{ formStyle }}</component>
    <div class="top mgr-top"><div>
      <h1><UIcon name="i-lucide-briefcase" class="ic" />{{ L('لوحة المدير التنفيذي', 'Executive Manager Dashboard') }}</h1>
      <div class="sub">{{ today }}<template v-if="data?.me"> · {{ data.me.username }}</template><template v-if="data"> · {{ L('بانتظار اعتمادك', 'Awaiting your approval') }}: <b data-testid="mgr-pending-count">{{ data.approvals.pendingCount }}</b></template></div>
    </div></div>

    <div v-if="error" class="card" data-testid="mgr-forbidden">
      {{ L('هذه اللوحة مخصوصة للمدير التنفيذي فقط.', 'This dashboard is for the executive manager only.') }}
      <NuxtLink :to="localePath('/')" class="btn o s" style="margin-inline-start:8px">{{ L('لوحة المكتب', 'Office dashboard') }}</NuxtLink>
    </div>

    <template v-else-if="data">
      <!-- Papers stack: every pending letter, one after another, scroll to flip through -->
      <div v-if="stackMsg" class="mgr-done" data-testid="mgr-stack-msg">{{ stackMsg }}</div>
      <div v-if="papers.length" class="mgr-zoom" data-testid="mgr-zoom">
        <span>{{ L('الأوراق بانتظار اعتمادك', 'Papers awaiting your approval') }} ({{ papers.length }})</span>
        <span class="mgr-zoom-btns">
          <button type="button" class="btn o s" data-testid="mgr-zoom-out" aria-label="-" @click="uz = Math.max(0.6, +(uz - 0.15).toFixed(2))">−</button>
          <b dir="ltr">{{ Math.round(zz * 100) }}%</b>
          <button type="button" class="btn o s" data-testid="mgr-zoom-in" aria-label="+" @click="uz = Math.min(2.5, +(uz + 0.15).toFixed(2))">+</button>
          <button type="button" class="btn o s" data-testid="mgr-zoom-fit" @click="uz = 1">{{ L('ملاءمة', 'Fit') }}</button>
        </span>
      </div>

      <div v-if="papersLoading" class="card" data-testid="mgr-papers-loading">{{ L('جارٍ تحميل الأوراق…', 'Loading papers…') }}</div>
      <div v-else-if="!papers.length" class="card mgr-empty" data-testid="mgr-pending-none">{{ L('لا طلبات بانتظار الاعتماد ✓', 'Nothing awaiting approval ✓') }}</div>

      <section v-for="(p, i) in papers" :key="p.meta.id" class="mgr-paper" data-testid="mgr-paper" :data-paper-id="p.meta.id">
        <!-- The paper itself first -->
        <div v-if="p.detail" class="a4wrap mgr-a4wrap" :style="{ '--z': zz }">
          <div class="a4" data-testid="mgr-paper-a4">
            <img :src="'/api/letterhead/top'" class="lh" alt="">
            <div v-if="!p.done" class="draftmk">DRAFT / مسودة</div>
            <div v-if="!isForm(p.detail.type) && p.detail.type !== 'entry_daily'" class="meta"><span dir="ltr">{{ p.detail.status === 'draft' ? '' : fmtDate(p.detail.issued_at) }}</span><span /></div>
            <div class="flow" :style="paperFont(p)" :class="[{ exp: p.detail.type === 'exp' }, p.tier ? 't' + p.tier : '']"><div class="ed" :dir="p.detail.body_dir || 'ltr'"><div class="tiptap" v-html="withManagerSignature(normalizeLetterHtml(p.detail.body_html), p.detail.manager_signature)" /></div>
              <div v-if="isCert(p.detail.type) && p.detail.status !== 'draft'" class="vn"><div>To verify this certificate, scan the QR code or open the verification page and enter the reference number shown below the QR code. Any change to the text cancels its validity unless certified by the office.</div><div class="vr">للتحقق من صحة هذه الشهادة، امسح رمز الاستجابة السريعة أو افتح صفحة التحقق وأدخل رقم المرجع الموضح أسفل رمز الاستجابة السريعة. أي تغيير في النص يلغي صلاحيتها ما لم يعتمده المكتب.</div></div><div v-if="(isSalary(p.detail.type) || isEmp(p.detail.type)) && p.detail.status !== 'draft'" class="red" dir="ltr">This certificate is void if altered and valid for 3 months from the issue date.</div><div class="qrb" :class="{ fq: isForm(p.detail.type) && p.detail.type !== 'leave', fql: p.detail.type === 'leave' }"><span class="qrwrap" :style="paperQr(p)"><img :src="p.detail.qr || qrPh" alt="QR"><span class="qrr" dir="ltr"><span v-if="p.detail.ref_no">{{ p.detail.ref_no }}</span></span></span></div>
            </div>
            <img :src="'/api/letterhead/foot'" class="lf" alt="">
          </div>
        </div>
        <div v-else class="err">{{ p.err }}</div>

        <!-- Who / what, then the decision, directly under the paper -->
        <div class="mgr-paper-meta">
          <b>{{ i + 1 }} / {{ papers.length }} · {{ typeLabel(p.meta.type, locale) }}</b>
          <span>{{ p.meta.employee_name }} <span class="sub" dir="ltr">{{ p.meta.employee_file_no }}</span></span>
          <span class="tag" :class="p.meta.waiting_days >= 3 ? 't-bad' : 't-warn'">{{ p.meta.waiting_days }} {{ L('يوم', 'days') }}</span>
        </div>
        <div v-if="p.err && p.detail" class="err" data-testid="mgr-paper-err">{{ p.err }}</div>
        <div v-if="p.done" class="mgr-done" data-testid="mgr-approved-signed">{{ L('تم الاعتماد — توقيعك على الختم ✓', 'Approved — your signature is on the stamp ✓') }} <button type="button" class="btn o s" data-testid="mgr-hide-done" @click="papers = papers.filter(x => x.meta.id !== p.meta.id)">{{ L('إخفاء', 'Hide') }}</button></div>
        <input v-if="!p.done && p.detail" v-model="p.reason" class="mgr-reason" data-testid="mgr-pv-reason" :placeholder="L('السبب (اختياري للإرجاع أو الرفض)', 'Reason (optional for return / reject)')">
        <div v-if="!p.done && p.detail" class="mgr-decide">
          <button class="btn g mgr-approve" data-testid="mgr-pv-approve" :disabled="p.busy" @click="decide(p, 'approve')"><UIcon name="i-lucide-check" class="ic" />{{ L('اعتماد', 'Approve') }}</button>
          <button class="btn o" data-testid="mgr-pv-return" :disabled="p.busy" @click="decide(p, 'return')">{{ L('إرجاع للتعديل', 'Return for edit') }}</button>
          <button class="btn d" data-testid="mgr-pv-reject" :disabled="p.busy" @click="decide(p, 'reject')">{{ L('رفض', 'Reject') }}</button>
        </div>
        <NuxtLink :to="localePath('/requests/' + p.meta.id)" class="mgr-open-full" data-testid="mgr-open-full">{{ L('فتح الطلب كاملاً', 'Open full request') }}</NuxtLink>
      </section>

      <div class="sub" style="margin:14px 0 22px">
        {{ L('مرجعة للمكتب للتعديل', 'Returned to office') }}: <b>{{ data.approvals.returnedCount }}</b> ·
        {{ L('صدر هذا الشهر', 'Issued this month') }}: <b>{{ data.approvals.issuedThisMonth }}</b>
      </div>

      <!-- Summary below the papers -->
      <div class="row" style="margin-bottom:16px">
        <div v-for="c in kpis" :key="c.k" class="card kpi c" :class="c.cls" :data-testid="'mgr-kpi-' + c.k" role="link" tabindex="0"
             @click="navigateTo(localePath(c.to))" @keyup.enter="navigateTo(localePath(c.to))">
          <span><UIcon :name="'i-lucide-' + c.icon" class="ic" />{{ c.label }}</span><b>{{ c.v ?? '—' }}</b>
        </div>
      </div>

      <div class="row" style="align-items:flex-start">
        <div class="card mgr-half" data-testid="mgr-payroll">
          <h3 style="margin-top:0"><UIcon name="i-lucide-wallet" class="ic" />{{ L('المرتبات', 'Payroll') }}<template v-if="data.payroll.month"> — <span dir="ltr">{{ data.payroll.month }}</span></template></h3>
          <template v-if="data.payroll.month">
            <div class="row">
              <div class="kpi"><span>{{ L('الإجمالي', 'Total') }}</span><b dir="ltr">{{ fmtN(data.payroll.totals.all) }}</b></div>
              <div class="kpi"><span>{{ L('عدد الموظفين', 'Employees') }}</span><b>{{ data.payroll.rows }}</b></div>
            </div>
            <div class="sub">
              {{ L('بنك', 'Bank') }}: <b dir="ltr">{{ fmtN(data.payroll.totals.bank) }}</b> ·
              {{ L('بطاقة مسبقة', 'Prepay') }}: <b dir="ltr">{{ fmtN(data.payroll.totals.prepay) }}</b> ·
              {{ L('نقدي', 'Cash') }}: <b dir="ltr">{{ fmtN(data.payroll.totals.cash) }}</b>
            </div>
            <div class="sub" v-if="data.payroll.planned !== null">{{ L('المخطط (الميزانية)', 'Planned (budget)') }}: <b dir="ltr">{{ fmtN(data.payroll.planned) }}</b></div>
            <span class="tag" :class="data.payroll.locked ? 't-ok' : 't-warn'" data-testid="mgr-payroll-state">{{ data.payroll.locked ? L('مقفل', 'Locked') : L('مسودة — غير مقفل', 'Draft — not locked') }}</span>
          </template>
          <div v-else class="sub">{{ L('لا مرتبات بعد', 'No payroll yet') }}</div>
          <div style="margin-top:10px"><NuxtLink :to="localePath('/payroll')" class="btn o s">{{ L('فتح المرتبات', 'Open payroll') }}</NuxtLink></div>
        </div>

        <div class="card mgr-half" data-testid="mgr-mine">
          <h3 style="margin-top:0"><UIcon name="i-lucide-history" class="ic" />{{ L('قراراتك هذا الشهر', 'Your decisions this month') }}</h3>
          <div class="row">
            <div class="kpi ok"><span>{{ L('اعتمدت', 'Approved') }}</span><b>{{ data.mine.decisionsThisMonth.approve }}</b></div>
            <div class="kpi warn"><span>{{ L('أعدت للتعديل', 'Returned') }}</span><b>{{ data.mine.decisionsThisMonth.return }}</b></div>
            <div class="kpi bad"><span>{{ L('رفضت', 'Rejected') }}</span><b>{{ data.mine.decisionsThisMonth.reject }}</b></div>
          </div>
          <div class="tw"><table>
            <tr v-for="r in data.mine.recent" :key="r.letter_id + r.at" data-testid="mgr-decision-row" @click="navigateTo(localePath('/requests/' + r.letter_id))">
              <td><span class="tag" :class="actCls(r.action)">{{ actTxt(r.action) }}</span></td>
              <td>{{ r.employee_name }} — {{ typeLabel(r.type, locale) }}</td>
              <td dir="ltr">{{ fmtD(String(r.at).slice(0, 10)) }}</td>
            </tr>
            <tr v-if="!data.mine.recent.length"><td colspan="3">{{ L('لا قرارات مسجلة بعد', 'No decisions recorded yet') }}</td></tr>
          </table></div>
        </div>
      </div>

      <h3><UIcon name="i-lucide-radar" class="ic" />{{ L('وثائق منتهية أو تنتهي قريباً', 'Expired / expiring soon') }}</h3>
      <div class="row">
        <div class="card kpi bad" data-testid="mgr-exp-expired" role="link" tabindex="0" @click="navigateTo(localePath('/employees?exp=expired'))"><span>{{ L('منتهية', 'Expired') }}</span><b>{{ data.documents.expired }}</b></div>
        <div class="card kpi warn" data-testid="mgr-exp-30" role="link" tabindex="0" @click="navigateTo(localePath('/employees?exp=30'))"><span>{{ L('تنتهي خلال 30 يوم', 'Within 30 days') }}</span><b>{{ data.documents.expiring30 }}</b></div>
        <div class="card kpi" data-testid="mgr-exp-60" role="link" tabindex="0" @click="navigateTo(localePath('/employees?exp=60'))"><span>{{ L('تنتهي خلال 60 يوم', 'Within 60 days') }}</span><b>{{ data.documents.expiring60 }}</b></div>
        <div class="card kpi" data-testid="mgr-exp-90" role="link" tabindex="0" @click="navigateTo(localePath('/employees?exp=90'))"><span>{{ L('تنتهي خلال 90 يوم', 'Within 90 days') }}</span><b>{{ data.documents.expiring90 }}</b></div>
      </div>
    </template>
  </div>
</template>

<style scoped>
.mgr-top{margin-bottom:10px}
.mgr-zoom{position:sticky;top:0;z-index:14;display:flex;align-items:center;justify-content:space-between;gap:10px;background:var(--bg);padding:8px 2px;font-weight:700}
.mgr-zoom-btns{display:flex;align-items:center;gap:6px}
.mgr-zoom-btns .btn{min-width:40px;min-height:40px;font-size:16px}
.mgr-done{background:#DDF1E8;color:var(--ok);border:1px solid var(--ok);border-radius:10px;padding:10px 14px;font-weight:700;margin-bottom:10px}
.mgr-empty{text-align:center;font-weight:700;padding:26px}
.mgr-paper{margin-bottom:34px;padding-bottom:22px;border-bottom:3px solid var(--line)}
.mgr-a4wrap{margin-top:0;padding:10px 0 14px;overflow-x:auto}
.mgr-a4wrap .a4{margin:0 auto;zoom:var(--z,1)}
.mgr-paper-meta{display:flex;flex-wrap:wrap;align-items:center;gap:8px 14px;margin:12px 2px 10px;font-size:15px}
.mgr-reason{width:100%;min-height:48px;font-size:16px;margin-bottom:10px}
.mgr-decide{display:grid;grid-template-columns:1fr 1fr;gap:10px}
.mgr-decide .btn{min-height:54px;font-size:16px;border-radius:12px}
.mgr-approve{grid-column:1/-1;font-size:18px!important}
.mgr-open-full{display:inline-block;margin-top:12px;color:var(--mut);font-size:13px}
.mgr-half{flex:1;min-width:min(280px,100%)}
@media(max-width:820px){
  .mgr-zoom{top:52px}
  .mgr h1{font-size:19px}
  .mgr .kpi{min-width:calc(50% - 8px)}
  .mgr-paper{margin-bottom:26px}
}
@supports not (zoom:1){
  .mgr-a4wrap .a4{transform:scale(var(--z,1));transform-origin:top center;margin-bottom:calc((var(--z,1) - 1) * 297mm)}
}
</style>
