<script setup lang="ts">
import { LETTER_TYPES, typeLabel, isReq } from '../../../shared/letters'
const props = defineProps<{ kind?: string }>()
const req = props.kind === 'requests'; const base = req ? '/requests' : '/letters'
const typesList = LETTER_TYPES.filter(x => isReq(x.value) === req)
const { t, locale } = useI18n(); const localePath = useLocalePath()
const apr = ref(''); const q = ref(''); const qd = ref('')
// In-app confirmation naming the exact record (batch item; replaces the browser confirm, same office-only authority and audit).
const delTarget = ref<any>(null); const delBusy = ref(false)
function delLetter(r: any) { delTarget.value = r }
async function doDelete() {
  if (!delTarget.value || delBusy.value) return
  delBusy.value = true
  try { await $fetch(`/api/letters/${delTarget.value.id}`, { method: 'DELETE' as any }); delTarget.value = null; refresh() } catch { alert(t('form.error')) } finally { delBusy.value = false }
}
// Bulk delete (approved): office selects several old requests and deletes them at once; each deletion is audit-logged server-side.
const sel = ref<Set<number>>(new Set())
const allSel = computed(() => !!data.value?.rows?.length && data.value.rows.every((r: any) => sel.value.has(r.id)))
function toggleAll() { const s = new Set(sel.value); if (allSel.value) { for (const r of data.value?.rows || []) s.delete(r.id) } else { for (const r of data.value?.rows || []) s.add(r.id) } sel.value = s }
function toggleOne(id: number) { const s = new Set(sel.value); s.has(id) ? s.delete(id) : s.add(id); sel.value = s }
const bulkBusy = ref(false)
async function delSelected() {
  const n = sel.value.size; if (!n || bulkBusy.value) return
  if (!confirm(t('letters.delConfirmBulk', { n }))) return
  bulkBusy.value = true; let fail = 0
  for (const id of [...sel.value]) { try { await $fetch(`/api/letters/${id}`, { method: 'DELETE' as any }) } catch { fail++ } }
  bulkBusy.value = false; sel.value = new Set(); if (fail) alert(t('form.error')); refresh()
}; const status = ref(''); const type = ref(''); const page = ref(1)
const per = ref(Number((process.client && localStorage.getItem('jap.perPage')) || 25))
let tm: any; watch(qd, v => { clearTimeout(tm); tm = setTimeout(() => { q.value = v }, 300) })
const { data, refresh } = await useFetch<any>('/api/letters', { query: computed(() => ({ scope: req ? 'forms' : 'letters', q: q.value || undefined, status: status.value || undefined, approval: apr.value || undefined, type: type.value || undefined, page: page.value, size: per.value })), headers: useRequestHeaders(['cookie']), watch: [q, status, type, page, per] })
watch([q, status, type, apr], () => { page.value = 1 })
const pages = computed(() => Math.max(1, Math.ceil((data.value?.total ?? 0) / per.value)))
watch(per, v => { if (process.client) localStorage.setItem('jap.perPage', String(v)); page.value = 1 })
const fmt = (s: string | null) => { if (!s) return '—'; const d = new Date(s); const p = (n: number) => String(n).padStart(2, '0'); return `${p(d.getDate())}/${p(d.getMonth() + 1)}/${d.getFullYear()}` }
const { data: me } = useNuxtData('me')
// User-editable table columns (show/hide, reorder, resize; persisted per user)
const tableKey = req ? 'requests' : 'letters'
const colDefs = computed(() => [
  { key: 'serial', label: t('emp.serial') }, { key: 'ref', label: t('letters.ref') }, { key: 'type', label: t('letters.type') },
  { key: 'emp', label: t('emp.emp') }, { key: 'file', label: t('emp.file') }, { key: 'date', label: t('letters.date') }, { key: 'status', label: t('emp.status') }])
const tp = useTablePrefs(tableKey, colDefs.value)
const colLabel = (k: string) => colDefs.value.find(c => c.key === k)?.label || k
const mhideKeys = ['serial', 'file', 'date']
// Plain table print (his Dec 9: exactly the visible columns, no letterhead)
const printTable = useTablePrint()
const aprTxt: any = { submitted: locale.value === 'ar' ? 'بانتظار المدير' : 'Awaiting manager', returned: locale.value === 'ar' ? 'مرجع للتعديل' : 'Returned', rejected: locale.value === 'ar' ? 'مرفوض' : 'Rejected', cancelled: locale.value === 'ar' ? 'ملغى' : 'Cancelled' }
const cellText = (k: string, r: any, ri: number): string => {
  if (k === 'serial') return String((page.value - 1) * per.value + ri + 1)
  if (k === 'ref') return r.ref_no || t('letters.noref')
  if (k === 'type') return typeLabel(r.type, locale.value)
  if (k === 'emp') return r.employee_name || ''
  if (k === 'file') return r.employee_file_no || ''
  if (k === 'date') return fmt(r.issued_at || r.created_at)
  return t('letters.st_' + r.status) + (r.approval && r.status === 'draft' ? ' - ' + (aprTxt[r.approval] || '') : '')
}
function printRows() { printTable({ title: t(req ? 'nav.requests' : 'nav.letters'), headers: tp.visibleCols.value.map(colLabel), rows: (data.value?.rows || []).map((r: any, i: number) => tp.visibleCols.value.map(k => cellText(k, r, i))), dir: locale.value === 'ar' ? 'rtl' : 'ltr' }) }
let rz: { key: string; x: number; w: number } | null = null
function rzStart(e: MouseEvent, k: string) { const th = (e.target as HTMLElement).closest('th'); if (!th) return; rz = { key: k, x: e.clientX, w: th.getBoundingClientRect().width }; e.preventDefault(); e.stopPropagation() }
onMounted(() => {
  tp.load()
  window.addEventListener('mousemove', (e) => { if (rz) tp.setWidth(rz.key, Math.min(1200, Math.max(50, rz.w + (e.clientX - rz.x) * (document.documentElement.dir === 'rtl' ? -1 : 1)))) })
  window.addEventListener('mouseup', () => { rz = null })
})
</script>
<template>
  <div class="phone-letters">
    <div class="top"><div><h1><UIcon name="i-lucide-file-text" class="ic" />{{ t(req ? 'nav.requests' : 'nav.letters') }}</h1><div class="sub" data-testid="total">{{ t('emp.total') }}: {{ data?.total }}</div></div>
      <div class="row"><TableCols :cols="colDefs" :tp="tp" /><button class="btn o" data-testid="tbl-print" @click="printRows"><UIcon name="i-lucide-printer" class="ic" />{{ t('tbl.print') }}</button><button v-if="req && me?.role === 'office' && sel.size" class="btn o" data-testid="del-selected" :disabled="bulkBusy" @click="delSelected">{{ t('letters.delSelected', { n: sel.size }) }}</button><NuxtLink v-if="me?.role === 'office'" :to="localePath(base + '/new')" class="btn" data-testid="new-letter"><UIcon name="i-lucide-file-plus" class="ic" />{{ req ? t('requests.new') : t('letters.new') }}</NuxtLink><input v-model="qd" class="search wide" :placeholder="t('letters.search')" :aria-label="t('letters.search')" data-testid="search" autocomplete="off"><span class="search-hint" data-testid="search-hint">{{ t('letters.search') }}</span></div></div>
    <div v-if="req" class="chips"><span class="chip" :class="{ on: apr === 'submitted' }" data-testid="chip-awaiting" @click="apr = apr === 'submitted' ? '' : 'submitted'">{{ locale === 'ar' ? 'بانتظار المدير' : 'Awaiting manager' }}</span><span class="chip" :class="{ on: apr === 'returned' }" data-testid="chip-returned" @click="apr = apr === 'returned' ? '' : 'returned'">{{ locale === 'ar' ? 'مرجعة للتعديل' : 'Returned' }}</span></div>
    <div class="chips phone-filter"><span v-for="s in ['', 'draft', 'issued', 'voided']" :key="s" class="chip" :class="{ on: status === s }" :data-testid="'chip-' + (s || 'all')" @click="status = s">{{ t(s ? 'letters.st_' + s : 'emp.all') }}</span>
      <select v-model="type" class="search" style="width:auto" data-testid="type-filter"><option value="">{{ t('letters.alltypes') }}</option><option v-for="x in typesList" :key="x.value" :value="x.value">{{ typeLabel(x.value, locale) }}</option></select></div>
    <section class="phone-only phone-cards">
      <label v-if="req && me?.role === 'office' && data?.rows?.length" class="phone-check">
        <input type="checkbox" data-testid="phone-sel-all" :checked="allSel" @change="toggleAll">{{ locale === 'ar' ? 'تحديد الكل في هذه الصفحة' : 'Select all on this page' }}
      </label>
      <article v-for="r in data?.rows" :key="r.id" class="phone-card" data-testid="phone-letter-row">
        <NuxtLink :to="localePath(base + '/' + r.id)" class="phone-card-title">{{ r.employee_name || typeLabel(r.type, locale) }}</NuxtLink>
        <div v-if="r.employee_name">{{ typeLabel(r.type, locale) }}</div>
        <div><bdi>{{ r.ref_no || t('letters.noref') }}</bdi> <bdi v-if="r.employee_file_no">· {{ r.employee_file_no }}</bdi> <span v-if="/^T/i.test(r.employee_file_no || '')" class="tag t-warn">TEST</span></div>
        <div class="phone-meta"><span class="tag" :class="r.status === 'issued' ? 't-ok' : r.status === 'voided' ? 't-bad' : 't-warn'">{{ t('letters.st_' + r.status) }}</span>
          <span v-if="r.approval && r.status === 'draft'" class="tag t-warn">{{ aprTxt[r.approval] }}</span><bdi>{{ fmt(r.issued_at || r.created_at) }}</bdi></div>
        <div v-if="me?.role === 'office'" class="phone-card-actions">
          <label v-if="req" class="phone-check"><input type="checkbox" :checked="sel.has(r.id)" @change="toggleOne(r.id)">{{ locale === 'ar' ? 'تحديد الطلب' : 'Select request' }}</label>
          <button class="btn d" type="button" data-testid="phone-del-letter" :aria-label="t('letters.delete') + ' ' + (r.ref_no || ('#' + r.id))" @click="delLetter(r)"><UIcon name="i-lucide-trash-2" class="ic" />{{ t('letters.delete') }}</button>
        </div>
      </article>
      <div v-if="!data?.rows?.length" class="phone-card">{{ t('letters.none') }}</div>
    </section>
    <div class="card phone-pagination" style="padding:0"><div class="tw desktop-only"><table class="emp cards" :class="{ upref: tp.hasCustom.value }"><tbody>
      <tr><th v-if="req && me?.role === 'office'" style="width:30px"><input type="checkbox" data-testid="sel-all" :checked="allSel" @change="toggleAll"></th><th v-for="k in tp.visibleCols.value" :key="k" :class="{ mhide: mhideKeys.includes(k) }" :data-testid="k === 'serial' ? 'serial-h' : undefined" :style="tp.widthOf(k) ? { width: tp.widthOf(k) + 'px' } : {}">{{ colLabel(k) }}<span class="colrz" @mousedown="rzStart($event, k)" @click.stop /></th><th v-if="me?.role === 'office'"></th></tr>
      <tr v-for="(r, ri) in data?.rows" :key="r.id" class="c" data-testid="lrow" @click="navigateTo(localePath(base + '/' + r.id))">
        <td v-if="req && me?.role === 'office'" @click.stop><input type="checkbox" data-testid="sel-row" :checked="sel.has(r.id)" @change="toggleOne(r.id)"></td><td v-for="k in tp.visibleCols.value" :key="k" :class="{ mhide: mhideKeys.includes(k) }" :data-label="colLabel(k)" :dir="k === 'serial' || k === 'ref' ? 'ltr' : undefined" :data-testid="k === 'serial' ? 'serial' : undefined" :style="k === 'ref' ? 'text-align:start' : ''"><template v-if="k === 'serial'">{{ (page - 1) * per + ri + 1 }}</template><template v-else-if="k === 'ref'"><b>{{ r.ref_no || t('letters.noref') }}</b></template><template v-else-if="k === 'type'">{{ typeLabel(r.type, locale) }}</template><template v-else-if="k === 'emp'">{{ r.employee_name }}</template><template v-else-if="k === 'file'">{{ r.employee_file_no }} <span v-if="/^T/i.test(r.employee_file_no || '')" class="tag t-warn" data-testid="test-badge">TEST</span></template><template v-else-if="k === 'date'">{{ fmt(r.issued_at || r.created_at) }}</template><template v-else><span class="tag" :class="r.status === 'issued' ? 't-ok' : r.status === 'voided' ? 't-bad' : 't-warn'">{{ t('letters.st_' + r.status) }}</span> <span v-if="r.approval && r.status === 'draft'" class="tag t-warn" data-testid="row-approval">{{ ({ submitted: locale === 'ar' ? 'بانتظار المدير' : 'Awaiting manager', returned: locale === 'ar' ? 'مرجع للتعديل' : 'Returned', rejected: locale === 'ar' ? 'مرفوض' : 'Rejected', cancelled: locale === 'ar' ? 'ملغى' : 'Cancelled' } as any)[r.approval] }}</span></template></td><td v-if="me?.role === 'office'"><button class="btn o s" data-testid="del-letter" :aria-label="t('letters.delete') + ' ' + (r.ref_no || ('#' + r.id))" @click.stop="delLetter(r)">🗑 <span class="dlbl">{{ t('letters.delete') }}</span></button></td></tr>
      <tr v-if="!data?.rows?.length"><td :colspan="Math.max(1, tp.visibleCols.value.length + (req && me?.role === 'office' ? 1 : 0) + (me?.role === 'office' ? 1 : 0))" data-testid="none">{{ t('letters.none') }}</td></tr>
    </tbody></table></div>
    <select v-model.number="per" data-testid="per" style="width:auto;padding:6px"><option :value="25">25</option><option :value="50">50</option><option :value="100">100</option><option :value="10000">{{ locale === 'ar' ? 'الكل' : 'All' }}</option></select> <div class="pg"><button class="btn o s" :disabled="page <= 1" @click="page--">{{ t('emp.prev') }}</button><span>{{ page }} / {{ pages }}</span><button class="btn o s" :disabled="page >= pages" @click="page++">{{ t('emp.next') }}</button></div></div>
    <div v-if="delTarget" class="dmb" data-testid="del-modal" @click.self="delTarget = null">
      <div class="card dmc">
        <p data-testid="del-modal-text">{{ t('letters.delConfirm', { ref: delTarget.ref_no || ('#' + delTarget.id) }) }}</p>
        <div class="row" style="justify-content:flex-end;gap:8px">
          <button class="btn o" data-testid="del-cancel" @click="delTarget = null">{{ t('emp.cancel') }}</button>
          <button class="btn d" data-testid="del-confirm" :disabled="delBusy" @click="doDelete">{{ t('letters.delete') }}</button>
        </div>
      </div>
    </div>
  </div>
</template>

<style scoped>
.dmb{position:fixed;inset:0;background:rgba(15,20,30,.45);display:flex;align-items:center;justify-content:center;z-index:70}
.dmc{max-width:430px;width:calc(100vw - 40px);padding:18px}
@media (max-width:1100px){.dlbl{display:none}}
</style>
