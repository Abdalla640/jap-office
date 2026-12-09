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
const { data: cur, refresh: refCur } = await useFetch<any>('/api/payroll', { query: { month }, headers: useRequestHeaders(['cookie']) })
watch(() => cur.value?.month, m => { if (m && !month.value) month.value = m })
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
  msg.value = ''
  try {
    if (editId.value) await $fetch(`/api/payroll/${editId.value}`, { method: 'PUT', body: { ...form.value, amount: Number(form.value.amount) } })
    else await $fetch('/api/payroll', { method: 'POST', body: { ...form.value, month: month.value, amount: Number(form.value.amount) } })
    form.value = { ...blank }; editId.value = 0; await refCur()
  } catch (e: any) { const c = e?.data?.statusMessage || 'error'; msg.value = te('pay.err_' + c) ? t('pay.err_' + c) : c }
}
function editRow(r: any) { editId.value = r.id; form.value = { employee_id: r.employee_id, channel: r.channel, amount: r.amount, days: r.days || '', remark: r.remark || '' } }
async function delRow(r: any) { if (!confirm(t('pay.delConfirm'))) return; await $fetch(`/api/payroll/${r.id}`, { method: 'DELETE' }); await refCur() }
const lockMsg = ref('')
async function toggleLock() { lockMsg.value = ''; try { await $fetch('/api/payroll/lock', { method: 'POST', body: { month: month.value, lock: !cur.value?.locked } }); await refCur() } catch (e: any) { lockMsg.value = e?.data?.statusMessage === 'manager_only' ? t('pay.unlockMgr') : t('form.error') } }
// archive
const aKey = ref(''); const aMonth = ref('')
const { data: arch, refresh: refArch } = await useFetch<any>('/api/payroll/archive', { query: { key: aKey }, headers: useRequestHeaders(['cookie']) })
const aMonths = computed<string[]>(() => [...new Set<string>((arch.value?.sources || []).map((s: any) => String(s.month)))].sort().reverse())
const aOptions = computed<any[]>(() => (arch.value?.sources || []).filter((s: any) => !aMonth.value || s.month === aMonth.value))
const page = ref(0); const per = ref(Number((process.client && localStorage.getItem('jap.perPage')) || 25))
const pageRows = computed(() => (arch.value?.rows || []).slice(page.value * per.value, page.value * per.value + per.value))
watch(per, v => { if (process.client) localStorage.setItem('jap.perPage', String(v)); page.value = 0 })
const entName = (c: string) => c === 'Palace office' ? t('pay.ent_office') : c === 'Stables' ? t('pay.ent_stables') : t('pay.ent_none')
</script>
<template>
  <div>
    <div class="top"><div><h1><UIcon name="i-lucide-banknote" class="ic" />{{ t('nav.payroll') }}</h1><div class="sub">{{ t('pay.sub') }}</div></div></div>
    <div class="row" style="margin-bottom:20px"><button class="btn" :class="{ o: tab !== 'cur' }" data-testid="tab-cur" @click="tab = 'cur'">{{ t('pay.cur') }}</button><button class="btn" :class="{ o: tab !== 'arch' }" data-testid="tab-arch" @click="tab = 'arch'">{{ t('pay.arch') }}</button><button class="btn" :class="{ o: tab !== 'bud' }" data-testid="tab-bud" @click="tab = 'bud'">{{ t('pay.tab_budget') }}</button></div>

    <template v-if="tab === 'bud'">
      <div class="row" style="margin-bottom:14px;align-items:end">
        <div><label>{{ t('pay.year') }}</label><select v-model="bYear" data-testid="bud-year" @change="() => refBud()"><option v-for="y in bud?.years || []" :key="y" :value="y">{{ y }}</option></select></div>
      </div>
      <div class="card"><div class="tw"><table>
        <tr><th>{{ t('pay.month_col') }}</th><th>{{ t('pay.planned') }}</th><th>{{ t('pay.payroll') }}</th><th>{{ t('pay.dues') }}</th><th>{{ t('pay.actual') }}</th><th>{{ t('pay.diff') }}</th><th>{{ t('pay.note') }}</th><th v-if="me?.role === 'office'"></th></tr>
        <tr v-for="m in bud?.months || []" :key="m.month" data-testid="bud-row">
          <td>{{ new Intl.DateTimeFormat(locale === 'ar' ? 'ar' : 'en', { month: 'long' }).format(new Date(m.month + '-02')) }} <span dir="ltr">{{ m.month.slice(0, 4) }}</span></td>
          <td dir="ltr" data-testid="bud-planned">{{ m.planned === null ? '—' : fmt(m.planned) }}</td>
          <td dir="ltr" data-testid="bud-payroll">{{ fmt(m.payroll) }}</td>
          <td dir="ltr" data-testid="bud-dues">{{ fmt(m.dues) }}</td>
          <td dir="ltr" data-testid="bud-actual">{{ fmt(m.actual) }}</td>
          <td dir="ltr" data-testid="bud-diff">{{ m.diff === null ? '—' : fmt(m.diff) }}</td>
          <td>{{ m.note || '—' }}</td>
          <td v-if="me?.role === 'office'"><button class="btn o s" data-testid="bud-edit" @click="bStart(m)">{{ t('form.editbtn') }}</button> <button v-if="m.planned !== null" class="btn o s" data-testid="bud-del" @click="bDel(m)">{{ t('rep.insDel') }}</button></td>
        </tr>
        <tr v-if="bEdit" data-testid="bud-form"><td colspan="6">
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
        <label>{{ t('pay.month') }}<input v-model="month" class="search" type="month" list="pay-months" style="width:150px" data-testid="pay-month" @change="refCur()"><datalist id="pay-months"><option v-for="m in cur?.months" :key="m" :value="m" /></datalist></label>
        <a v-if="month" class="btn o" data-testid="pay-csv" :href="`/api/payroll/csv?month=${month}`">{{ t('pay.csv') }}</a>
        <button v-if="canEdit && cur?.rows?.length" class="btn o" data-testid="pay-lock" @click="toggleLock">{{ cur?.locked ? t('pay.unlock') : t('pay.lock') }}</button>
        <span v-if="cur?.locked" class="tag ok" data-testid="pay-locked">{{ t('pay.locked') }}</span>
        <span v-if="lockMsg" class="err" data-testid="lock-err">{{ lockMsg }}</span>
      </div>
      <div class="row" style="margin-bottom:16px">
        <div v-for="c in ['bank', 'prepay', 'cash']" :key="c" class="card kpi" :data-testid="'kpi-' + c"><span>{{ chName(c) }}</span><b>{{ fmt(cur?.totals?.[c]) }}</b></div>
        <div class="card kpi ok" data-testid="kpi-all"><span>{{ t('pay.total') }}</span><b>{{ fmt(cur?.totals?.all) }}</b><span>{{ cur?.rows?.length || 0 }} {{ t('pay.lines') }}</span></div>
      </div>
      <div class="row" style="margin-bottom:12px"><span v-for="c in ['all', 'bank', 'prepay', 'cash']" :key="c" class="chip" :class="{ on: chFilter === c }" :data-testid="'chip-' + c" @click="chFilter = c">{{ c === 'all' ? t('emp.all') : chName(c) }}</span></div>
      <div class="card"><div class="tw"><table>
        <tr><th>{{ t('emp.emp') }}</th><th>{{ t('pay.channel') }}</th><th>{{ t('pay.amount') }}</th><th>{{ t('pay.days') }}</th><th>{{ t('pay.remark') }}</th><th v-if="canEdit"></th></tr>
        <tr v-for="r in rowsShown" :key="r.id" data-testid="pay-row">
          <td>{{ nm(r) }}<div class="sub" dir="ltr">{{ r.employee_id }}<span v-if="/^T/i.test(r.employee_id || '')" class="tag bad" data-testid="test-badge" style="margin-inline-start:6px">TEST</span></div></td>
          <td>{{ chName(r.channel) }}</td><td dir="ltr">{{ fmt(r.amount) }}</td><td>{{ r.days }}</td><td>{{ r.remark }}</td>
          <td v-if="canEdit" style="white-space:nowrap"><template v-if="r.status === 'draft'"><button class="btn o s" data-testid="pay-edit" @click="editRow(r)">{{ t('emp.edit') }}</button> <button class="btn d s" data-testid="pay-del" @click="delRow(r)">{{ t('emp.del') }}</button></template></td></tr>
        <tr v-if="!rowsShown.length"><td colspan="6" class="sub">{{ t('pay.noRows') }}</td></tr>
      </table></div></div>
      <div v-if="canEdit && month && !cur?.locked" class="card" style="margin-top:14px" data-testid="pay-form">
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
      <div v-if="arch?.source" class="card"><div class="tw"><table>
        <tr><th>{{ t('pay.srcRow') }}</th><th>{{ t('pay.srcId') }}</th><th>{{ t('pay.srcName') }}</th><th>{{ t('pay.srcAmount') }}</th><th>{{ t('pay.srcRemark') }}</th></tr>
        <tr v-for="r in pageRows" :key="r.source_row" data-testid="arch-row"><td dir="ltr">{{ r.source_row }}</td><td dir="ltr">{{ r.employee_id }}</td><td>{{ locale === 'ar' && r.name_ar ? r.name_ar : r.name }}</td><td dir="ltr">{{ r.amount === null ? '' : fmt(r.amount) }}</td><td>{{ r.remark }}</td></tr>
      </table></div>
      <div class="row" style="margin-top:10px;align-items:center"><select v-model.number="per" data-testid="per" style="width:auto;padding:6px"><option :value="25">25</option><option :value="50">50</option><option :value="100">100</option><option :value="10000">{{ locale === 'ar' ? 'الكل' : 'All' }}</option></select><button class="btn o s" :disabled="page === 0" @click="page--">{{ t('emp.prev') }}</button><span class="sub">{{ page * per + 1 }}-{{ Math.min(page * per + per, arch.rows.length) }} / {{ arch.rows.length }}</span><button class="btn o s" :disabled="page * per + per >= arch.rows.length" @click="page++">{{ t('emp.next') }}</button></div></div>
      <div v-else class="card sub" data-testid="arch-empty">{{ t('pay.choose') }}</div>
    </template>
  </div>
</template>
