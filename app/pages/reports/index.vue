<script setup lang="ts">
import { isReq, typeLabel } from '../../../shared/letters'
const { t, locale } = useI18n(); const localePath = useLocalePath()
// global search
const gs = ref(''); const gsRes = ref<any>(null); let gtm: any
const gsSearch = () => { clearTimeout(gtm); gtm = setTimeout(async () => { gsRes.value = gs.value.trim() ? await $fetch('/api/reports/search', { query: { q: gs.value } }) : null }, 300) }
const goRow = (r: any) => navigateTo(localePath((isReq(r.type) ? '/requests/' : '/letters/') + r.id))
const fmtD = (s: string) => s ? String(s).slice(8, 10) + '/' + String(s).slice(5, 7) + '/' + String(s).slice(0, 4) : ''
// archived staff
const { data: archived } = await useFetch<any>('/api/employees', { query: { status: 'ended', size: 100 }, headers: useRequestHeaders(['cookie']) })
// Documents report: server-side pagination + type/date filters + true total (batch item; was a flat 300-capped list).
const dKind = ref(''); const dFrom = ref(''); const dTo = ref(''); const dPage = ref(1)
const dPer = ref(Number((process.client && localStorage.getItem('jap.perPage')) || 25))
const { data: earch } = await useFetch<any>('/api/reports/documents', { query: computed(() => ({ paged: 1, kind: dKind.value || undefined, from: dFrom.value || undefined, to: dTo.value || undefined, page: dPage.value, size: dPer.value })), headers: useRequestHeaders(['cookie']), watch: [dKind, dFrom, dTo, dPage, dPer] })
watch([dKind, dFrom, dTo], () => { dPage.value = 1 })
watch(dPer, v => { if (process.client) localStorage.setItem('jap.perPage', String(v)); dPage.value = 1 })
const dPages = computed(() => Math.max(1, Math.ceil((earch.value?.total ?? 0) / dPer.value)))
// deleted-documents archive (office only): soft-deleted docs with who/when, view and restore
const { data: me } = useNuxtData('me')
const isOffice = computed(() => me.value?.role === 'office')
const { data: delArch, refresh: refreshDelArch } = await useFetch<any[]>('/api/reports/documents', { query: { archived: 1 }, headers: useRequestHeaders(['cookie']), immediate: isOffice.value })
const restoreDoc = async (d: any) => { await $fetch('/api/documents-archive/restore', { method: 'POST', body: { file_no: d.file_no, kind: d.kind } }); await refreshDelArch() }
const nm = (r: any) => (locale.value === 'ar' && r.name_ar ? r.name_ar : r.name_en)
</script>
<template>
  <div class="phone-reports">
    <div class="top"><div><h1><UIcon name="i-lucide-bar-chart-3" class="ic" />{{ t('nav.reports') }}</h1></div></div>
    <h3><UIcon name="i-lucide-search" class="ic" />{{ t('rep.gsTitle') }}</h3>
    <input v-model="gs" class="search wide" data-testid="gs-search" :placeholder="t('rep.gsPh')" :aria-label="t('rep.gsPh')" style="margin-bottom:12px" @input="gsSearch"><span class="search-hint" data-testid="gs-search-hint">{{ t('rep.gsPh') }}</span>
    <div v-if="gsRes" class="card" data-testid="gs-res"><div class="tw phone-stack-table"><table><tbody>
      <tr v-for="e in gsRes.employees" :key="'e' + e.file_no" class="c" data-testid="gs-emp" @click="navigateTo(localePath('/employees/' + e.file_no))">
        <td dir="ltr">{{ e.file_no }}<span v-if="/^T/i.test(e.file_no || '')" class="tag bad" style="margin-inline-start:6px">TEST</span></td><td>{{ nm(e) }}</td><td>{{ t('rep.employee') }}</td><td>{{ t('rep.balance') }}: {{ e.balance }}</td><td>{{ t('rep.docs') }}: {{ e.docs }}</td></tr>
      <tr v-for="r in gsRes.letters" :key="'l' + r.id" class="c" data-testid="gs-letter" @click="goRow(r)">
        <td dir="ltr">{{ r.employee_file_no || '—' }}</td><td>{{ r.employee_name }}</td><td>{{ typeLabel(r.type, locale) }}</td><td dir="ltr" colspan="2"><b>{{ r.ref_no || t('letters.noref') }}</b></td></tr>
      <tr v-if="!gsRes.employees.length && !gsRes.letters.length"><td colspan="5" class="sub">{{ t('emp.none') }}</td></tr>
    </tbody></table></div></div>
    <h3 style="margin-top:22px"><UIcon name="i-lucide-folder-open" class="ic" />{{ t('rep.earchTitle') }}</h3>
    <div class="row phone-tools" style="gap:8px;flex-wrap:wrap;align-items:center;margin-bottom:8px">
      <select v-model="dKind" class="search" style="width:auto" data-testid="rep-kind"><option value="">{{ t('emp.all') }}</option><option v-for="k in earch?.kinds || []" :key="k" :value="k">{{ t('doc.' + k) }}</option></select>
      <DatePick v-model="dFrom" testid="rep-from" :placeholder="t('rep.from')" />
      <DatePick v-model="dTo" testid="rep-to" :placeholder="t('rep.to')" />
      <span class="sub" data-testid="rep-count">{{ t('emp.total') }}: {{ earch?.total ?? 0 }}</span>
    </div>
    <div class="card"><div class="tw phone-stack-table"><table><tbody>
      <tr class="phone-table-head"><th>{{ t('emp.emp') }}</th><th>{{ t('rep.docType') }}</th><th>{{ t('rep.docDate') }}</th></tr>
      <tr v-for="d in earch?.rows || []" :key="d.file_no + d.kind" class="c" data-testid="earch-row" @click="navigateTo(localePath('/employees/' + d.file_no))">
        <td>{{ nm(d) }} <span dir="ltr" class="sub">{{ d.file_no }}</span></td><td>{{ t('doc.' + d.kind) }}</td><td dir="ltr">{{ fmtD(d.created_at) }}</td></tr>
      <tr v-if="!(earch?.rows || []).length"><td colspan="3" class="sub">{{ t('rep.noDocs') }}</td></tr>
    </tbody></table></div>
    <div class="phone-rep-pager" style="display:flex;align-items:center;gap:10px;padding:8px">
      <select v-model.number="dPer" data-testid="rep-per" style="width:auto;padding:6px"><option :value="25">25</option><option :value="50">50</option><option :value="100">100</option></select>
      <div class="pg"><button class="btn o s" data-testid="rep-prev" :disabled="dPage <= 1" @click="dPage--">{{ t('emp.prev') }}</button><span data-testid="rep-page">{{ dPage }} / {{ dPages }}</span><button class="btn o s" data-testid="rep-next" :disabled="dPage >= dPages" @click="dPage++">{{ t('emp.next') }}</button></div>
    </div></div>
    <h3 style="margin-top:22px"><UIcon name="i-lucide-archive" class="ic" />{{ t('rep.archTitle') }}</h3>
    <div class="card"><div class="tw phone-stack-table"><table><tbody>
      <tr class="phone-table-head"><th>{{ t('emp.file') }}</th><th>{{ t('emp.emp') }}</th><th>{{ t('rep.cancelledOn') }}</th></tr>
      <tr v-for="e in archived?.rows" :key="e.file_no" class="c" data-testid="arch-row" @click="navigateTo(localePath('/employees/' + e.file_no))">
        <td dir="ltr">{{ e.file_no }}<span v-if="/^T/i.test(e.file_no || '')" class="tag bad" style="margin-inline-start:6px">TEST</span></td><td>{{ nm(e) }}</td><td dir="ltr">{{ fmtD(e.cancelled_on) }}</td></tr>
      <tr v-if="!archived?.rows?.length"><td colspan="3" class="sub">{{ t('emp.none') }}</td></tr>
    </tbody></table></div></div>
    <template v-if="isOffice">
    <h3 style="margin-top:22px"><UIcon name="i-lucide-trash-2" class="ic" />{{ t('rep.delArchTitle') }}</h3>
    <div class="card" data-testid="del-arch"><div class="tw phone-stack-table"><table><tbody>
      <tr class="phone-table-head"><th>{{ t('emp.emp') }}</th><th>{{ t('rep.docType') }}</th><th>{{ t('rep.deletedOn') }}</th><th>{{ t('rep.deletedBy') }}</th><th></th></tr>
      <tr v-for="d in delArch" :key="d.file_no + d.kind" data-testid="del-arch-row">
        <td>{{ nm(d) }} <span dir="ltr" class="sub">{{ d.file_no }}</span></td><td>{{ t('doc.' + d.kind) }}</td><td dir="ltr">{{ fmtD(d.deleted_at) }}</td><td>{{ d.deleted_by_name || '—' }}</td>
        <td><a class="btn o s" :href="'/api/employees/' + d.file_no + '/documents/' + d.kind + '?archived=1'" target="_blank" data-testid="del-arch-view">{{ t('rep.viewDoc') }}</a> <button class="btn o s" data-testid="del-arch-restore" @click="restoreDoc(d)">{{ t('rep.restore') }}</button></td></tr>
      <tr v-if="!delArch?.length"><td colspan="5" class="sub">{{ t('rep.delArchNone') }}</td></tr>
    </tbody></table></div></div>
    </template>
  </div>
</template>
