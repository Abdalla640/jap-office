<script setup lang="ts">
const { t, te, locale } = useI18n(); const localePath = useLocalePath()
const { data: me } = useNuxtData('me')
const canEdit = computed(() => ['office', 'manager'].includes(me.value?.role))
const tab = ref<'cur' | 'arch' | 'bud'>('cur')
// budget
const bYear = ref('')
const { data: bud, refresh: refBud } = await useFetch<any>('/api/payroll/budget', { query: { year: bYear }, headers: useRequestHeaders(['cookie']) })
watch(() => bud.value?.year, y => { if (y && !bYear.value) bYear.value = y })
const bEdit = ref(''); const bPlanned = ref<any>(''); const bNote = ref(''); const bMsg = ref('')
function bStart(m: any) { bEdit.value = m.month; bPlanned.value = m.planned ?? ''; bNote.value = m.note || ''; bMsg.value = '' }
async function bSave() {
  bMsg.value = ''
  try { await $fetch('/api/payroll/budget', { method: 'PUT', body: { month: bEdit.value, planned: Number(bPlanned.value), note: bNote.value } }); bEdit.value = ''; await refBud() }
  catch { bMsg.value = t('form.error') }
}
async function bDel(m: any) { if (!confirm(t('pay.delConfirmB'))) return; await $fetch(`/api/payroll/budget/${m.month}`, { method: 'DELETE' }); await refBud() }
// current
const month = ref('')
// Default view: current Dubai month (explicit TZ keeps SSR/client identical). Existing drafts stay one pick away in the datalist.
const nowDubaiMonth = new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Dubai' }).slice(0, 7)
const selMonth = computed(() => month.value || nowDubaiMonth)
const { data: cur, refresh: refCur, status: curStatus, error: curErr } = await useFetch<any>('/api/payroll', { query: computed(() => ({ month: selMonth.value })), headers: useRequestHeaders(['cookie']) })
// Distinct states: loading, failed fetch, and true empty (no draft). Empty never masquerades as zero amounts,
// and a failed/pending load never exposes stale rows, totals, export or mutation controls.
const loaded = computed(() => curStatus.value === 'success' && !curErr.value)
const noDraft = computed(() => loaded.value && !(cur.value?.rows || []).length)
// Month switch never carries an edit target or stale form into another month's draft.
watch(selMonth, () => { editId.value = 0; form.value = { ...blank }; msg.value = ''; lockMsg.value = ''; fillMsg.value = '' })
const chFilter = ref('all')
const chName = (c: string) => t('pay.ch_' + c)
const nm = (r: any) => (locale.value === 'ar' && r.name_ar ? r.name_ar : r.name_en) || r.employee_id
const rowsShown = computed(() => (cur.value?.rows || []).filter((r: any) => chFilter.value === 'all' || r.channel === chFilter.value))
const fmt = (n: any) => Number(n || 0).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })
// add / edit
const blank = { employee_id: '', channel: 'bank', amount: '', days: '', remark: '' }
const form = ref<any>({ ...blank }); const editId = ref(0); const msg = ref('')
const empVal = computed({ get: () => form.value.employee_id, set: v => { form.value.employee_id = String(v).split(' - ')[0] } })
async function save() {
  if (!loaded.value) return
  msg.value = ''
  try {
    if (editId.value) await $fetch(`/api/payroll/${editId.value}`, { method: 'PUT', body: { ...form.value, amount: Number(form.value.amount) } })
    else await $fetch('/api/payroll', { method: 'POST', body: { ...form.value, month: selMonth.value, amount: Number(form.value.amount) } })
    form.value = { ...blank }; editId.value = 0; await refCur()
  } catch (e: any) { const c = e?.data?.statusMessage || 'error'; msg.value = te('pay.err_' + c) ? t('pay.err_' + c) : c }
}
function editRow(r: any) { editId.value = r.id; form.value = { employee_id: r.employee_id, channel: r.channel, amount: r.amount, days: r.days || '', remark: r.remark || '' } }
async function delRow(r: any) { if (!confirm(t('pay.delConfirm'))) return; await $fetch(`/api/payroll/${r.id}`, { method: 'DELETE' }); await refCur() }
const lockMsg = ref('')
async function toggleLock() {
  if (!loaded.value) return
  lockMsg.value = ''
  const unlocking = !!cur.value?.locked
  let reason = ''
  if (unlocking) {
    reason = (window.prompt(t('pay.reopenReason')) || '').trim()
    if (!reason) return
  }
  try { await $fetch('/api/payroll/lock', { method: 'POST', body: { month: selMonth.value, lock: !cur.value?.locked, reason } }); await refCur() }
  catch (e: any) {
    const c = e?.data?.statusMessage || ''
    lockMsg.value = c === 'reopen_manager_only' || c === 'manager_only' ? t('pay.unlockMgr')
      : c === 'bank_file_sent' ? t('pay.reopenBankSent')
      : c === 'reopen_reason_required' ? t('pay.reopenReason')
      : t('form.error')
  }
}
const fillMsg = ref('')
async function fillMonth() {
  if (!loaded.value) return
  fillMsg.value = ''; lockMsg.value = ''
  if (!confirm(t('pay.fillConfirm'))) return
  try { const r: any = await $fetch('/api/payroll/fill', { method: 'POST', body: { month: selMonth.value } }); fillMsg.value = t('pay.fillDone', { n: r.added }); await refCur() }
  catch (e: any) { lockMsg.value = e?.data?.statusMessage === 'month_locked' ? t('pay.fillLocked') : t('form.error') }
}
// archive
const aKey = ref(''); const aMonth = ref('')
const { data: arch, refresh: refArch } = await useFetch<any>('/api/payroll/archive', { query: { key: aKey }, headers: useRequestHeaders(['cookie']) })
const aMonths = computed<string[]>(() => [...new Set<string>((arch.value?.sources || []).map((s: any) => String(s.month)))].sort().reverse())
const aOptions = computed<any[]>(() => (arch.value?.sources || []).filter((s: any) => !aMonth.value || s.month === aMonth.value))
const page = ref(0); const per = ref(Number((process.client && localStorage.getItem('jap.perPage')) || 25))
const pageRows = computed(() => (arch.value?.rows || []).slice(page.value * per.value, page.value * per.value + per.value))
watch(per, v => { if (process.client) localStorage.setItem('jap.perPage', String(v)); page.value = 0 })
const entName = (c: string) => c === 'Palace office' ? t('pay.ent_office') : c === 'Stables' ? t('pay.ent_stables') : t('pay.ent_none')
// User-editable table columns (show/hide, reorder, resize; persisted per user)
function mkPrefs(key: string, defs: { key: string; label: string }[]) {
  const tp = useTablePrefs(key, defs)
  const label = (k: string) => defs.find(c => c.key === k)?.label || k
  let rz: { key: string; x: number; w: number } | null = null
  const rzStart = (e: MouseEvent, k: string) => { const th = (e.target as HTMLElement).closest('th'); if (!th) return; rz = { key: k, x: e.clientX, w: th.getBoundingClientRect().width }; e.preventDefault(); e.stopPropagation() }
  onMounted(() => {
    tp.load()
    window.addEventListener('mousemove', (e) => { if (rz) tp.setWidth(rz.key, Math.min(1200, Math.max(50, rz.w + (e.clientX - rz.x) * (document.documentElement.dir === 'rtl' ? -1 : 1)))) })
    window.addEventListener('mouseup', () => { rz = null })
  })
  return { tp, label, rzStart }
}
const budDefs = computed(() => [
  { key: 'month', label: t('pay.month_col') }, { key: 'planned', label: t('pay.planned') }, { key: 'payroll', label: t('pay.payroll') },
  { key: 'dues', label: t('pay.dues') }, { key: 'actual', label: t('pay.actual') }, { key: 'diff', label: t('pay.diff') }, { key: 'note', label: t('pay.note') }])
const budTp = mkPrefs('payroll_bud', budDefs.value)
const curDefs = computed(() => [
  { key: 'emp', label: t('emp.emp') }, { key: 'channel', label: t('pay.channel') }, { key: 'amount', label: t('pay.amount') },
  { key: 'days', label: t('pay.days') }, { key: 'remark', label: t('pay.remark') }])
const curTp = mkPrefs('payroll_cur', curDefs.value)
const archDefs = computed(() => [
  { key: 'row', label: t('pay.srcRow') }, { key: 'id', label: t('pay.srcId') }, { key: 'name', label: t('pay.srcName') },
  { key: 'amount', label: t('pay.srcAmount') }, { key: 'remark', label: t('pay.srcRemark') }])
const archTp = mkPrefs('payroll_arch', archDefs.value)
// Plain table print (his Dec 9: exactly the visible columns, no letterhead)
const printTable = useTablePrint()
const curCell = (k: string, r: any): string => {
  if (k === 'emp') return nm(r)
  if (k === 'channel') return chName(r.channel)
  if (k === 'amount') return fmt(r.amount)
  if (k === 'days') return String(r.days || '')
  return r.remark || ''
}
function printCur() { if (!loaded.value) return; printTable({ title: t('nav.payroll') + ' ' + selMonth.value, headers: curTp.tp.visibleCols.value.map(curTp.label), rows: rowsShown.value.map((r: any) => curTp.tp.visibleCols.value.map(k => curCell(k, r))), dir: locale.value === 'ar' ? 'rtl' : 'ltr' }) }
</script>
<template>
  <div>
    <div class="top"><div><h1><UIcon name="i-lucide-banknote" class="ic" />{{ t('nav.payroll') }}</h1><div class="sub">{{ t('pay.sub') }}</div></div></div>
    <div class="row" style="margin-bottom:20px"><button class="btn" :class="{ o: tab !== 'cur' }" data-testid="tab-cur" @click="tab = 'cur'">{{ t('pay.cur') }}</button><button class="btn" :class="{ o: tab !== 'arch' }" data-testid="tab-arch" @click="tab = 'arch'">{{ t('pay.arch') }}</button><button class="btn" :class="{ o: tab !== 'bud' }" data-testid="tab-bud" @click="tab = 'bud'">{{ t('pay.tab_budget') }}</button></div>

    <template v-if="tab === 'bud'">
      <div class="row" style="margin-bottom:14px;align-items:end">
        <div><label>{{ t('pay.year') }}</label><select v-model="bYear" data-testid="bud-year" @change="() => refBud()"><option v-for="y in bud?.years || []" :key="y" :value="y">{{ y }}</option></select></div>
      </div>
      <div class="card"><div class="row" style="justify-content:flex-end;margin-bottom:8px"><TableCols :cols="budDefs" :tp="budTp.tp" /></div><div class="tw"><table class="emp" :class="{ upref: budTp.tp.hasCustom.value }">
        <tr><th v-for="k in budTp.tp.visibleCols.value" :key="k" :style="budTp.tp.widthOf(k) ? { width: budTp.tp.widthOf(k) + 'px' } : {}">{{ budTp.label(k) }}<span class="colrz" @mousedown="budTp.rzStart($event, k)" @click.stop /></th><th v-if="me?.role === 'office'"></th></tr>
        <tr v-for="m in bud?.months || []" :key="m.month" data-testid="bud-row">
          <td v-for="k in budTp.tp.visibleCols.value" :key="k" :data-label="budTp.label(k)" :dir="k === 'month' ? undefined : 'ltr'" :data-testid="k === 'planned' ? 'bud-planned' : k === 'payroll' ? 'bud-payroll' : k === 'dues' ? 'bud-dues' : k === 'actual' ? 'bud-actual' : k === 'diff' ? 'bud-diff' : undefined"><template v-if="k === 'month'">{{ new Intl.DateTimeFormat(locale === 'ar' ? 'ar' : 'en', { month: 'long' }).format(new Date(m.month + '-02')) }} <span dir="ltr">{{ m.month.slice(0, 4) }}</span></template><template v-else-if="k === 'planned'">{{ m.planned === null ? '—' : fmt(m.planned) }}</template><template v-else-if="k === 'payroll'">{{ fmt(m.payroll) }}</template><template v-else-if="k === 'dues'">{{ fmt(m.dues) }}</template><template v-else-if="k === 'actual'">{{ fmt(m.actual) }}</template><template v-else-if="k === 'diff'">{{ m.diff === null ? '—' : fmt(m.diff) }}</template><template v-else>{{ m.note || '—' }}</template></td>
          <td v-if="me?.role === 'office'"><button class="btn o s" data-testid="bud-edit" @click="bStart(m)">{{ t('form.editbtn') }}</button> <button v-if="m.planned !== null" class="btn o s" data-testid="bud-del" @click="bDel(m)">{{ t('rep.insDel') }}</button></td>
        </tr>
        <tr v-if="bEdit" data-testid="bud-form"><td :colspan="Math.max(1, budTp.tp.visibleCols.value.length)">
          <label dir="ltr">{{ bEdit }}</label>
          <label>{{ t('pay.planned') }}</label><input v-model="bPlanned" type="number" min="0" step="0.01" data-testid="bud-f-planned" dir="ltr">
          <label>{{ t('pay.note') }}</label><input v-model="bNote" data-testid="bud-f-note">
          <div class="row" style="margin-top:8px"><button class="btn s" data-testid="bud-save" @click="bSave">{{ t('pay.setPlanned') }}</button><button class="btn o s" data-testid="bud-cancel" @click="bEdit = ''">{{ t('form.cancel') }}</button></div>
          <div v-if="bMsg" class="err" data-testid="bud-err">{{ bMsg }}</div>
        </td></tr>
      </table></div></div>
      <div class="card" v-if="bud" data-testid="bud-totals"><div class="tw"><table>
        <tr><th></th><th>{{ t('pay.planned') }}</th><th>{{ t('pay.payroll') }}</th><th>{{ t('pay.dues') }}</th><th>{{ t('pay.actual') }}</th></tr>
        <tr v-for="k in ['q1','q2','q3','q4','h1','h2','m9','year']" :key="k" data-testid="bud-tot"><td>{{ k === 'year' ? t('pay.yearTotal') : k.startsWith('q') ? t('pay.q') + ' ' + k.slice(1) : t('pay.' + k) }}</td><td dir="ltr">{{ fmt(bud.totals[k].planned) }}</td><td dir="ltr">{{ fmt(bud.totals[k].payroll) }}</td><td dir="ltr" data-testid="bud-tot-dues">{{ fmt(bud.totals[k].dues) }}</td><td dir="ltr">{{ fmt(bud.totals[k].actual) }}</td></tr>
      </table></div></div>
    </template>

    <template v-if="tab === 'cur'">
      <div class="row" style="margin-bottom:14px;align-items:end">
        <label>{{ t('pay.month') }}<input :value="selMonth" class="search" type="month" list="pay-months" style="width:150px" data-testid="pay-month" @change="month = ($event.target as HTMLInputElement).value"><datalist id="pay-months"><option v-for="m in cur?.months" :key="m" :value="m" /></datalist></label>
        <a v-if="loaded && selMonth" class="btn o" data-testid="pay-csv" :href="`/api/payroll/csv?month=${selMonth}`">{{ t('pay.csv') }}</a>
        <button v-if="canEdit && loaded && selMonth && !cur?.locked" class="btn o" data-testid="pay-fill" @click="fillMonth">{{ t('pay.fill') }}</button>
        <button v-if="canEdit && loaded && cur?.rows?.length" class="btn o" data-testid="pay-lock" @click="toggleLock">{{ cur?.locked ? t('pay.unlock') : t('pay.lock') }}</button>
        <span v-if="cur?.locked" class="tag ok" data-testid="pay-locked">{{ t('pay.locked') }}</span>
        <span v-if="lockMsg" class="err" data-testid="lock-err">{{ lockMsg }}</span>
        <span v-if="fillMsg" class="tag ok" data-testid="fill-ok">{{ fillMsg }}</span>
      </div>
      <div style="margin-bottom:16px">
        <div v-if="curStatus === 'pending'" class="card" data-testid="pay-loading">{{ t('pay.loading') }}</div>
        <div v-else-if="curErr" class="card err" data-testid="pay-loaderr">{{ t('pay.loadError') }}</div>
        <div v-else-if="noDraft" class="card" style="border-style:dashed" data-testid="pay-nodraft">{{ t('pay.noDraft', { month: selMonth }) }}</div>
      </div>
      <div class="row" style="margin-bottom:16px">
        <div v-for="c in ['bank', 'prepay', 'cash']" :key="c" class="card kpi" :data-testid="'kpi-' + c"><span>{{ chName(c) }}</span><b>{{ !loaded || noDraft ? '—' : fmt(cur?.totals?.[c]) }}</b></div>
        <div class="card kpi ok" data-testid="kpi-all"><span>{{ t('pay.total') }}</span><b>{{ !loaded || noDraft ? '—' : fmt(cur?.totals?.all) }}</b><span>{{ !loaded || noDraft ? '—' : (cur?.rows?.length || 0) + ' ' + t('pay.lines') }}</span></div>
      </div>
      <div class="row" style="margin-bottom:12px"><span v-for="c in ['all', 'bank', 'prepay', 'cash']" :key="c" class="chip" :class="{ on: chFilter === c }" :data-testid="'chip-' + c" @click="chFilter = c">{{ c === 'all' ? t('emp.all') : chName(c) }}</span></div>
      <div class="card"><div class="row" style="justify-content:flex-end;margin-bottom:8px"><TableCols class="pay-desktop" :cols="curDefs" :tp="curTp.tp" /><button v-if="loaded" class="btn o" data-testid="tbl-print" @click="printCur"><UIcon name="i-lucide-printer" class="ic" />{{ t('tbl.print') }}</button></div><div class="tw pay-desktop"><table class="emp" :class="{ upref: curTp.tp.hasCustom.value }">
        <tr><th v-for="k in curTp.tp.visibleCols.value" :key="k" :style="curTp.tp.widthOf(k) ? { width: curTp.tp.widthOf(k) + 'px' } : {}">{{ curTp.label(k) }}<span class="colrz" @mousedown="curTp.rzStart($event, k)" @click.stop /></th><th v-if="canEdit"></th></tr>
        <template v-if="loaded"><tr v-for="r in rowsShown" :key="r.id" data-testid="pay-row">
          <td v-for="k in curTp.tp.visibleCols.value" :key="k" :data-label="curTp.label(k)" :dir="k === 'amount' ? 'ltr' : undefined"><template v-if="k === 'emp'">{{ nm(r) }}<div class="sub" dir="ltr">{{ r.employee_id }}<span v-if="/^T/i.test(r.employee_id || '')" class="tag bad" data-testid="test-badge" style="margin-inline-start:6px">TEST</span></div></template><template v-else-if="k === 'channel'">{{ chName(r.channel) }}</template><template v-else-if="k === 'amount'">{{ fmt(r.amount) }}</template><template v-else-if="k === 'days'">{{ r.days }}</template><template v-else>{{ r.remark }}</template></td>
          <td v-if="canEdit" style="white-space:nowrap"><template v-if="r.status === 'draft'"><button class="btn o s" data-testid="pay-edit" @click="editRow(r)">{{ t('emp.edit') }}</button> <button class="btn d s" data-testid="pay-del" @click="delRow(r)">{{ t('emp.del') }}</button></template></td></tr></template>
        <template v-if="loaded"><tr v-if="!rowsShown.length"><td :colspan="Math.max(1, curTp.tp.visibleCols.value.length + (canEdit ? 1 : 0))" class="sub">{{ t('pay.noRows') }}</td></tr></template>
      </table></div>
      <div v-if="loaded" class="pay-mobile" data-testid="pay-mobile-list">
        <article v-for="r in rowsShown" :key="r.id" class="pay-mobile-card" data-testid="pay-mobile-card">
          <div class="pay-mobile-primary"><strong dir="auto">{{ nm(r) }}</strong><b class="pay-mobile-amount" :aria-label="t('pay.amount') + ': ' + fmt(r.amount)"><span dir="ltr">{{ fmt(r.amount) }}</span> <small>{{ locale === 'ar' ? 'درهم' : 'AED' }}</small></b></div>
          <div class="pay-mobile-secondary"><span>{{ chName(r.channel) }}</span><span class="pay-mobile-note" dir="auto">{{ r.remark || '—' }}</span></div>
          <div class="pay-mobile-tools"><span dir="ltr">{{ r.employee_id }} <span v-if="/^T/i.test(r.employee_id || '')">TEST</span></span><span v-if="r.days !== null && r.days !== undefined && r.days !== ''">{{ t('pay.days') }}: {{ r.days }}</span><div v-if="canEdit && r.status === 'draft'" class="pay-mobile-actions"><button class="btn o s" data-testid="pay-mobile-edit" @click="editRow(r)">{{ t('emp.edit') }}</button><button class="btn d s" data-testid="pay-mobile-del" @click="delRow(r)">{{ t('emp.del') }}</button></div></div>
        </article>
          <div v-if="!rowsShown.length" class="sub">{{ t('pay.noRows') }}</div>
      </div></div>
      <div v-if="canEdit && loaded && selMonth && !cur?.locked" class="card" style="margin-top:14px" data-testid="pay-form">
        <b>{{ editId ? t('pay.editRow') : t('pay.addRow') }}</b>
        <div class="row" style="align-items:end;margin-top:8px">
          <label v-if="!editId" style="flex:1;min-width:180px">{{ t('emp.emp') }}<EmpPick v-model="empVal" testid="pay-emp" /></label>
          <label>{{ t('pay.channel') }}<select v-model="form.channel" class="search" data-testid="pay-ch"><option value="bank">{{ chName('bank') }}</option><option value="prepay">{{ chName('prepay') }}</option><option value="cash">{{ chName('cash') }}</option></select></label>
          <label>{{ t('pay.amount') }}<input v-model="form.amount" dir="ltr" type="number" min="0" step="0.01" data-testid="pay-amount"></label>
          <label>{{ t('pay.days') }}<input v-model="form.days" dir="ltr" type="number" min="0" data-testid="pay-days"></label>
          <label style="flex:1;min-width:140px">{{ t('pay.remark') }}<input v-model="form.remark" data-testid="pay-remark"></label>
          <button class="btn" data-testid="pay-save" @click="save">{{ t('letters.save') }}</button>
          <button v-if="editId" class="btn o" @click="editId = 0; form = { ...blank }">{{ t('emp.cancel') }}</button>
        </div>
        <div v-if="msg" class="err" data-testid="pay-err">{{ msg }}</div>
      </div>
    </template>

    <template v-else>
      <div class="row" style="margin-bottom:14px;align-items:end">
        <label>{{ t('pay.month') }}<select v-model="aMonth" class="search" style="width:150px" data-testid="arch-month" @change="aKey = ''; page = 0"><option value="">{{ t('emp.all') }}</option><option v-for="m in aMonths" :key="m" :value="m">{{ m }}</option></select></label>
        <label style="flex:1;min-width:220px">{{ t('pay.edition') }}<select v-model="aKey" class="search" data-testid="arch-source" @change="page = 0"><option value="">{{ t('pay.choose') }}</option><option v-for="s in aOptions" :key="s.source_key" :value="s.source_key">{{ chName(s.channel) }} | {{ t('pay.ed') }} {{ s.edition }} | {{ s.original_name }}</option></select></label>
      </div>
      <div v-if="arch?.source" class="card" data-testid="arch-meta">
        <div class="row sub" style="gap:14px"><span>{{ entName(arch.source.entity) }}</span><span>{{ chName(arch.source.channel) }}</span><span>{{ arch.rows?.length }} {{ t('pay.lines') }}</span><span class="tag ok">{{ t('pay.archived') }}</span></div>
        <b dir="auto">{{ arch.source.original_name }}</b><div class="sub" dir="auto">{{ arch.source.source_sheet }}</div>
      </div>
      <div v-if="arch?.source" class="card"><div class="row pay-desktop" style="justify-content:flex-end;margin-bottom:8px"><TableCols :cols="archDefs" :tp="archTp.tp" /></div><div class="tw pay-desktop"><table class="emp" :class="{ upref: archTp.tp.hasCustom.value }">
        <tr><th v-for="k in archTp.tp.visibleCols.value" :key="k" :style="archTp.tp.widthOf(k) ? { width: archTp.tp.widthOf(k) + 'px' } : {}">{{ archTp.label(k) }}<span class="colrz" @mousedown="archTp.rzStart($event, k)" @click.stop /></th></tr>
        <tr v-for="r in pageRows" :key="r.source_row" data-testid="arch-row"><td v-for="k in archTp.tp.visibleCols.value" :key="k" :data-label="archTp.label(k)" :dir="k === 'row' || k === 'id' || k === 'amount' ? 'ltr' : undefined"><template v-if="k === 'row'">{{ r.source_row }}</template><template v-else-if="k === 'id'">{{ r.employee_id }}</template><template v-else-if="k === 'name'">{{ locale === 'ar' && r.name_ar ? r.name_ar : r.name }}</template><template v-else-if="k === 'amount'">{{ r.amount === null ? '' : fmt(r.amount) }}</template><template v-else>{{ r.remark }}</template></td></tr>
      </table></div>
      <div class="pay-mobile" data-testid="arch-mobile-list">
        <article v-for="r in pageRows" :key="r.source_row" class="pay-mobile-card" data-testid="arch-mobile-card">
          <div class="pay-mobile-primary"><strong dir="auto">{{ locale === 'ar' && r.name_ar ? r.name_ar : r.name }}</strong><b v-if="r.amount !== null" class="pay-mobile-amount" :aria-label="t('pay.amount') + ': ' + fmt(r.amount)"><span dir="ltr">{{ fmt(r.amount) }}</span> <small>{{ locale === 'ar' ? 'درهم' : 'AED' }}</small></b></div>
          <div class="pay-mobile-secondary"><span>{{ chName(arch.source.channel) }}</span><span class="pay-mobile-note" dir="auto">{{ r.remark || '—' }}</span></div>
          <div class="pay-mobile-tools"><span>{{ t('pay.srcRow') }} <b dir="ltr">{{ r.source_row }}</b></span><span v-if="r.employee_id" dir="ltr">{{ r.employee_id }}</span></div>
        </article>
      </div>
      <div class="row" style="margin-top:10px;align-items:center"><select v-model.number="per" data-testid="per" style="width:auto;padding:6px"><option :value="25">25</option><option :value="50">50</option><option :value="100">100</option><option :value="10000">{{ locale === 'ar' ? 'الكل' : 'All' }}</option></select><button class="btn o s" :disabled="page === 0" @click="page--">{{ t('emp.prev') }}</button><span class="sub">{{ page * per + 1 }}-{{ Math.min(page * per + per, arch.rows.length) }} / {{ arch.rows.length }}</span><button class="btn o s" :disabled="page * per + per >= arch.rows.length" @click="page++">{{ t('emp.next') }}</button></div></div>
      <div v-else class="card sub" data-testid="arch-empty">{{ t('pay.choose') }}</div>
    </template>
  </div>
</template>

<style scoped>
.pay-mobile { display:none }
@media (max-width: 640px) and (orientation: portrait) {
  .pay-desktop { display:none!important }
  .pay-mobile { display:grid; grid-template-columns:minmax(0,1fr); gap:10px; min-width:0 }
  .pay-mobile-card { min-width:0; border:1px solid var(--line); border-radius:12px; padding:12px; background:var(--card,#fff) }
  .pay-mobile-primary { display:grid; grid-template-columns:minmax(0,1fr) auto; gap:8px 10px; align-items:start; font-size:16px; line-height:1.45 }
  .pay-mobile-primary strong,.pay-mobile-note { min-width:0; word-break:normal; overflow-wrap:break-word }
  .pay-mobile-amount { font-variant-numeric:tabular-nums; font-size:17px; text-align:end; min-width:0 }
  .pay-mobile-amount span { display:inline-block; white-space:nowrap }
  .pay-mobile-amount small { display:inline-block; font-size:12px; color:var(--mut) }
  .pay-mobile-secondary { display:grid; grid-template-columns:auto minmax(0,1fr); align-items:start; gap:6px 10px; font-size:14px; line-height:1.55; margin-top:6px; color:var(--mut) }
  .pay-mobile-tools { display:flex; align-items:center; flex-wrap:wrap; gap:6px 10px; font-size:12px; margin-top:8px; color:var(--mut) }
  .pay-mobile-actions { display:flex; flex-wrap:wrap; gap:6px; margin-inline-start:auto }
  .pay-mobile-actions .btn { min-height:44px; min-width:44px }
  .pay-mobile-note { white-space:pre-wrap }
}
</style>
