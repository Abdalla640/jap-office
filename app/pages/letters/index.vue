<script setup lang="ts">
import { LETTER_TYPES, typeLabel, isReq } from '../../../shared/letters'
const props = defineProps<{ kind?: string }>()
const req = props.kind === 'requests'; const base = req ? '/requests' : '/letters'
const typesList = LETTER_TYPES.filter(x => isReq(x.value) === req)
const { t, locale } = useI18n(); const localePath = useLocalePath()
const apr = ref(''); const q = ref(''); const qd = ref('')
async function delLetter(r: any) {
  if (!confirm(t('letters.delConfirm', { ref: r.ref_no || ('#' + r.id) }))) return
  try { await $fetch(`/api/letters/${r.id}`, { method: 'DELETE' as any }); refresh() } catch { alert(t('form.error')) }
}; const status = ref(''); const type = ref(''); const page = ref(1)
const per = ref(Number((process.client && localStorage.getItem('jap.perPage')) || 25))
let tm: any; watch(qd, v => { clearTimeout(tm); tm = setTimeout(() => { q.value = v }, 300) })
const { data, refresh } = await useFetch<any>('/api/letters', { query: computed(() => ({ scope: req ? 'forms' : 'letters', q: q.value || undefined, status: status.value || undefined, approval: apr.value || undefined, type: type.value || undefined, page: page.value, size: per.value })), headers: useRequestHeaders(['cookie']), watch: [q, status, type, page, per] })
watch([q, status, type, apr], () => { page.value = 1 })
const pages = computed(() => Math.max(1, Math.ceil((data.value?.total ?? 0) / per.value)))
watch(per, v => { if (process.client) localStorage.setItem('jap.perPage', String(v)); page.value = 1 })
const fmt = (s: string | null) => { if (!s) return '—'; const d = new Date(s); const p = (n: number) => String(n).padStart(2, '0'); return `${p(d.getDate())}/${p(d.getMonth() + 1)}/${d.getFullYear()}` }
const { data: me } = useNuxtData('me')
</script>
<template>
  <div>
    <div class="top"><div><h1><UIcon name="i-lucide-file-text" class="ic" />{{ t(req ? 'nav.requests' : 'nav.letters') }}</h1><div class="sub" data-testid="total">{{ t('emp.total') }}: {{ data?.total }}</div></div>
      <div class="row"><NuxtLink v-if="me?.role === 'office'" :to="localePath(base + '/new')" class="btn" data-testid="new-letter"><UIcon name="i-lucide-file-plus" class="ic" />{{ req ? t('requests.new') : t('letters.new') }}</NuxtLink><input v-model="qd" class="search" :placeholder="t('letters.search')" data-testid="search" autocomplete="off"></div></div>
    <div v-if="req" class="chips"><span class="chip" :class="{ on: apr === 'submitted' }" data-testid="chip-awaiting" @click="apr = apr === 'submitted' ? '' : 'submitted'">{{ locale === 'ar' ? 'بانتظار المدير' : 'Awaiting manager' }}</span><span class="chip" :class="{ on: apr === 'returned' }" data-testid="chip-returned" @click="apr = apr === 'returned' ? '' : 'returned'">{{ locale === 'ar' ? 'مرجعة للتعديل' : 'Returned' }}</span></div>
    <div class="chips"><span v-for="s in ['', 'draft', 'issued', 'voided']" :key="s" class="chip" :class="{ on: status === s }" :data-testid="'chip-' + (s || 'all')" @click="status = s">{{ t(s ? 'letters.st_' + s : 'emp.all') }}</span>
      <select v-model="type" class="search" style="width:auto" data-testid="type-filter"><option value="">{{ t('letters.alltypes') }}</option><option v-for="x in typesList" :key="x.value" :value="x.value">{{ typeLabel(x.value, locale) }}</option></select></div>
    <div class="card" style="padding:0"><div class="tw"><table class="emp cards">
      <tr><th data-testid="serial-h">{{ t('emp.serial') }}</th><th>{{ t('letters.ref') }}</th><th>{{ t('letters.type') }}</th><th>{{ t('emp.emp') }}</th><th>{{ t('emp.file') }}</th><th>{{ t('letters.date') }}</th><th>{{ t('emp.status') }}</th><th v-if="me?.role === 'office'"></th></tr>
      <tr v-for="(r, ri) in data?.rows" :key="r.id" class="c" data-testid="lrow" @click="navigateTo(localePath(base + '/' + r.id))">
        <td :data-label="t('emp.serial')" dir="ltr" data-testid="serial">{{ (page - 1) * per + ri + 1 }}</td><td dir="ltr" style="text-align:start"><b>{{ r.ref_no || t('letters.noref') }}</b></td><td :data-label="t('letters.type')">{{ typeLabel(r.type, locale) }}</td><td :data-label="t('emp.emp')">{{ r.employee_name }}</td><td :data-label="t('emp.file')">{{ r.employee_file_no }} <span v-if="/^T/i.test(r.employee_file_no || '')" class="tag t-warn" data-testid="test-badge">TEST</span></td><td :data-label="t('letters.date')">{{ fmt(r.issued_at || r.created_at) }}</td><td :data-label="t('emp.status')"><span class="tag" :class="r.status === 'issued' ? 't-ok' : r.status === 'voided' ? 't-bad' : 't-warn'">{{ t('letters.st_' + r.status) }}</span> <span v-if="r.approval && r.status === 'draft'" class="tag t-warn" data-testid="row-approval">{{ ({ submitted: locale === 'ar' ? 'بانتظار المدير' : 'Awaiting manager', returned: locale === 'ar' ? 'مرجع للتعديل' : 'Returned', rejected: locale === 'ar' ? 'مرفوض' : 'Rejected', cancelled: locale === 'ar' ? 'ملغى' : 'Cancelled' } as any)[r.approval] }}</span></td><td v-if="me?.role === 'office'"><button class="btn o s" data-testid="del-letter" @click.stop="delLetter(r)">🗑</button></td></tr>
      <tr v-if="!data?.rows?.length"><td colspan="7" data-testid="none">{{ t('letters.none') }}</td></tr>
    </table></div>
    <select v-model.number="per" data-testid="per" style="width:auto;padding:6px"><option :value="25">25</option><option :value="50">50</option><option :value="100">100</option><option :value="10000">{{ locale === 'ar' ? 'الكل' : 'All' }}</option></select> <div class="pg"><button class="btn o s" :disabled="page <= 1" @click="page--">{{ t('emp.prev') }}</button><span>{{ page }} / {{ pages }}</span><button class="btn o s" :disabled="page >= pages" @click="page++">{{ t('emp.next') }}</button></div></div>
  </div>
</template>
