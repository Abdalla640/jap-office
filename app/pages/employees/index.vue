<script setup lang="ts">
import { nearestAlertExpiry as near } from '../../../shared/expiryAlerts'
const { t, locale } = useI18n(); const localePath = useLocalePath()
const route = useRoute()
const q = ref(''); const qd = ref(''); const status = ref(String(route.query.status || '')); const exp = ref(String(route.query.exp || '')); const page = ref(1)
const per = ref(Number((process.client && localStorage.getItem('jap.perPage')) || 25))
let tm: any; watch(qd, v => { clearTimeout(tm); tm = setTimeout(() => { q.value = v }, 300) })
const { data, pending } = await useFetch<any>('/api/employees', { query: computed(() => ({ q: q.value || undefined, status: status.value || undefined, exp: exp.value || undefined, page: page.value, size: per.value })), headers: useRequestHeaders(['cookie']), watch: [q, status, exp, page, per] })
watch([q, status, exp], () => { page.value = 1 })
const pages = computed(() => Math.max(1, Math.ceil((data.value?.total ?? 0) / per.value)))
watch(per, v => { if (process.client) localStorage.setItem('jap.perPage', String(v)); page.value = 1 })
const nm = (r: any) => (locale.value === 'ar' && r.name_ar ? r.name_ar : r.name_en)
const ph = (r: any) => '/api/employees/' + encodeURIComponent(r.file_no) + '/documents/photo'
const fmt = (d: string | null) => (d ? d.slice(8, 10) + '/' + d.slice(5, 7) + '/' + d.slice(0, 4) : '—')
const days = (d: string) => Math.round((new Date(d).getTime() - Date.now()) / 86400000)
const cls = (d: string | null) => (!d ? 't-gray' : days(d) < 0 ? 't-bad' : days(d) <= 60 ? 't-warn' : 't-ok')
const stCls = (s: string) => (s === 'active' ? 't-ok' : s === 'leave' ? 't-warn' : 't-gray')
const docs = (r: any) => { const d = near(r); return !d ? 'none' : days(d) < 0 ? 'expired' : days(d) <= 60 ? 'soon' : 'valid' }
const showForm = ref(false)
const { data: me } = useNuxtData('me')
async function saved(fn: string) { showForm.value = false; await navigateTo(localePath('/employees/' + fn)) }
const chips = [['', 'all'], ['active', 'active'], ['leave', 'leave'], ['ended', 'ended']]
const d = String(route.query.d || '1')
// User-editable table columns (show/hide, reorder, resize; persisted per user)
const colDefs = computed(() => [
  { key: 'serial', label: t('emp.serial') }, { key: 'name', label: t('emp.emp') }, { key: 'file', label: t('emp.file') },
  { key: 'job', label: t('emp.job') }, { key: 'place', label: t('emp.place') }, { key: 'nationality', label: t('emp.nationality') },
  { key: 'nearest', label: t('emp.nearest') }, { key: 'docs', label: t('emp.docs') }, { key: 'status', label: t('emp.status') }])
const tp = useTablePrefs('employees', colDefs.value)
const colLabel = (k: string) => colDefs.value.find(c => c.key === k)?.label || k
// Plain table print (his Dec 9: exactly the visible columns, no letterhead)
// Stat cards above the table (his Dec 9 approval: total, active, on leave, expired)
const stats = computed(() => (data.value as any)?.stats || null)
const printTable = useTablePrint()
const cellText = (k: string, r: any, ri: number): string => {
  if (k === 'serial') return String((page.value - 1) * per.value + ri + 1)
  if (k === 'name') return nm(r)
  if (k === 'file') return r.file_no
  if (k === 'job') return r.job_title || ''
  if (k === 'place') return (locale.value === 'ar' ? r.work_place_ar : r.work_place_en) || ''
  if (k === 'nationality') return r.nationality || ''
  if (k === 'nearest') return fmt(near(r))
  if (k === 'docs') return t('docs.' + docs(r))
  return t('emp.' + r.status)
}
function printEmps() { printTable({ title: t('emp.title'), headers: tp.visibleCols.value.map(colLabel), rows: (data.value?.rows || []).map((r: any, i: number) => tp.visibleCols.value.map(k => cellText(k, r, i))), dir: locale.value === 'ar' ? 'rtl' : 'ltr' }) }
let rz: { key: string; x: number; w: number } | null = null
function rzStart(e: MouseEvent, k: string) { const th = (e.target as HTMLElement).closest('th'); if (!th) return; rz = { key: k, x: e.clientX, w: th.getBoundingClientRect().width }; e.preventDefault(); e.stopPropagation() }
onMounted(() => {
  tp.load()
  window.addEventListener('mousemove', (e) => { if (rz) tp.setWidth(rz.key, Math.min(1200, Math.max(50, rz.w + (e.clientX - rz.x) * (document.documentElement.dir === 'rtl' ? -1 : 1)))) })
  window.addEventListener('mouseup', () => { rz = null })
})
</script>
<template>
  <div class="phone-employees" :class="'elv elv' + d">
    <div class="top"><div><h1><UIcon name="i-lucide-users" class="ic" />{{ t('emp.title') }}</h1><div class="sub" data-testid="total">{{ t('emp.total') }}: {{ data?.total }}</div></div>
      <div class="row"><TableCols :cols="colDefs" :tp="tp" /><button class="btn o" data-testid="tbl-print" @click="printEmps"><UIcon name="i-lucide-printer" class="ic" />{{ t('tbl.print') }}</button><a class="btn o" href="/api/employees/export" data-testid="export-xlsx"><UIcon name="i-lucide-file-spreadsheet" class="ic" />{{ t('emp.export') }}</a><button v-if="me?.role === 'office'" class="btn" data-testid="new-emp" @click="showForm = true"><UIcon name="i-lucide-user-plus" class="ic" />{{ t('form.newbtn') }}</button><input v-model="qd" class="search" :placeholder="t('emp.search')" data-testid="search" autocomplete="off"></div></div>
    <div v-if="stats" class="stats4" data-testid="emp-stats">
      <div class="card kpi" data-testid="st-total"><b>{{ stats.total }}</b><span>{{ t('emp.st_total') }}</span></div>
      <div class="card kpi ok" data-testid="st-active"><b>{{ stats.active }}</b><span>{{ t('emp.st_active') }}</span></div>
      <div class="card kpi warn" data-testid="st-leave"><b>{{ stats.leave }}</b><span>{{ t('emp.st_leave') }}</span></div>
      <div class="card kpi bad" data-testid="st-expired"><b>{{ stats.expired }}</b><span>{{ t('emp.st_expired') }}</span></div>
    </div>
    <div v-if="exp" class="chips"><span class="chip on" data-testid="exp-filter" @click="exp = ''">{{ t('emp.filter') }}: {{ t('dash.' + (exp === 'expired' ? 'expired' : 'expiring' + exp)) }} ✕</span></div>
    <div class="chips"><span v-for="c in chips" :key="c[0]" class="chip" :class="{ on: status === c[0] }" :data-testid="'chip-' + (c[0] || 'all')" @click="status = c[0] ?? ''">{{ t('emp.' + c[1]) }}</span></div>
    <div v-if="d === '2'" class="ecards desktop-only"><div v-for="r in data?.rows" :key="r.file_no" class="ecard" data-testid="row" @click="navigateTo(localePath('/employees/' + r.file_no))">
      <div class="ecard-top"><span class="av"><img v-if="r.has_photo" :src="ph(r)" loading="lazy" alt="">{{ r.has_photo ? '' : nm(r)[0] }}</span><div><b>{{ nm(r) }}</b><div class="sub" dir="ltr">{{ r.file_no }} <span v-if="/^T/i.test(r.file_no || '')" class="tag t-warn" data-testid="test-badge">TEST</span></div></div></div>
      <div class="ecard-mid"><span>{{ locale === 'ar' ? r.job_title_ar || r.job_title : r.job_title }}</span><span class="sub">{{ locale === 'ar' ? r.work_place_ar : r.work_place_en }}</span></div>
      <div class="ecard-bot"><span class="tag" :class="cls(near(r))" dir="ltr" :data-testid="'docs-' + r.file_no">{{ fmt(near(r)) }}</span><span class="tag" :class="stCls(r.status)">{{ t('emp.' + r.status) }}</span></div></div>
      <div v-if="!data?.rows?.length" class="card"><div class="empty"><div class="eic">🔍</div><b>{{ t('emp.none') }}</b></div></div></div>
    <section class="phone-only phone-cards">
      <article v-for="r in data?.rows" :key="r.file_no" class="phone-card" data-testid="phone-emp-row">
        <NuxtLink :to="localePath('/employees/' + r.file_no)" class="phone-card-title">
          <span class="av"><img v-if="r.has_photo" :src="ph(r)" loading="lazy" alt="">{{ r.has_photo ? '' : nm(r)?.[0] }}</span><span>{{ nm(r) }}</span>
        </NuxtLink>
        <div class="phone-meta"><bdi>{{ r.file_no }}</bdi> <span v-if="/^T/i.test(r.file_no || '')" class="tag t-warn">TEST</span> <span class="tag" :class="stCls(r.status)">{{ t('emp.' + r.status) }}</span></div>
        <div v-if="r.job_title || r.job_title_ar">{{ r.job_title }}</div>
        <div>{{ locale === 'ar' ? r.work_place_ar : r.work_place_en }}</div>
        <details><summary>{{ locale === 'ar' ? 'تفاصيل المستندات والموظف' : 'Document and employee details' }}</summary>
          <dl class="phone-card-facts">
            <div><dt>{{ t('emp.nationality') }}</dt><dd>{{ r.nationality || '—' }}</dd></div>
            <div><dt>{{ t('emp.nearest') }}</dt><dd><bdi>{{ fmt(near(r)) }}</bdi></dd></div>
            <div><dt>{{ t('emp.docs') }}</dt><dd>{{ t('docs.' + docs(r)) }}</dd></div>
          </dl>
        </details>
      </article>
      <div v-if="!pending && !data?.rows?.length" class="phone-card">{{ t('emp.none') }}</div>
    </section>
    <div :class="{ 'phone-show-pagination': d === '2' }" v-show="d !== '2'" class="card phone-pagination" style="padding:0"><div class="tw desktop-only"><table class="emp cards" :class="{ upref: tp.hasCustom.value }" :style="tp.hasCustom.value ? 'table-layout:fixed' : ''"><tbody>
      <tr><th v-for="k in tp.visibleCols.value" :key="k" :data-testid="k === 'serial' ? 'serial-h' : undefined" :style="tp.widthOf(k) ? { width: tp.widthOf(k) + 'px' } : {}">{{ colLabel(k) }}<span class="colrz" @mousedown="rzStart($event, k)" @click.stop /></th></tr>
      <tr v-for="(r, ri) in data?.rows" :key="r.file_no" class="c" data-testid="row" @click="navigateTo(localePath('/employees/' + r.file_no))">
        <td v-for="k in tp.visibleCols.value" :key="k" :data-label="colLabel(k)" :dir="k === 'serial' ? 'ltr' : undefined" :data-testid="k === 'serial' ? 'serial' : k === 'docs' ? 'docs-' + r.file_no : undefined" :style="k === 'status' ? 'white-space:nowrap' : ''"><template v-if="k === 'serial'">{{ (page - 1) * per + ri + 1 }}</template><template v-else-if="k === 'name'"><span class="av"><img v-if="r.has_photo" :src="ph(r)" loading="lazy" alt="">{{ r.has_photo ? '' : nm(r)[0] }}</span>{{ nm(r) }}</template><template v-else-if="k === 'file'">{{ r.file_no }} <span v-if="/^T/i.test(r.file_no || '')" class="tag t-warn" data-testid="test-badge">TEST</span></template><template v-else-if="k === 'job'">{{ r.job_title }}</template><template v-else-if="k === 'place'">{{ locale === 'ar' ? r.work_place_ar : r.work_place_en }}</template><template v-else-if="k === 'nationality'">{{ r.nationality }}</template><template v-else-if="k === 'nearest'"><span class="tag" :class="cls(near(r))" dir="ltr">{{ fmt(near(r)) }}</span></template><template v-else-if="k === 'docs'">{{ t('docs.' + docs(r)) }}</template><template v-else><span class="tag" :class="stCls(r.status)">{{ t('emp.' + r.status) }}</span></template></td></tr>
      <template v-if="pending"><tr v-for="i in 8" :key="'sk' + i"><td :colspan="Math.max(1, tp.visibleCols.value.length)"><span class="skl" :style="{ width: (35 + ((i * 17) % 55)) + '%' }"></span></td></tr></template><tr v-else-if="!data?.rows?.length"><td :colspan="Math.max(1, tp.visibleCols.value.length)"><div class="empty"><div class="eic">🔍</div><b>{{ t('emp.none') }}</b></div></td></tr>
    </tbody></table></div>
    <select v-model.number="per" data-testid="per" style="width:auto;padding:6px"><option :value="25">25</option><option :value="50">50</option><option :value="100">100</option><option :value="10000">{{ locale === 'ar' ? 'الكل' : 'All' }}</option></select> <div class="pg"><button class="btn o s" :disabled="page <= 1" @click="page--">{{ t('emp.prev') }}</button><span>{{ page }} / {{ pages }}</span><button class="btn o s" :disabled="page >= pages" @click="page++">{{ t('emp.next') }}</button></div></div>
    <EmployeeForm v-if="showForm" @saved="saved" @close="showForm = false" />
  </div>
</template>
