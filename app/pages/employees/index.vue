<script setup lang="ts">
const { t, locale } = useI18n(); const localePath = useLocalePath()
const route = useRoute()
const q = ref(''); const qd = ref(''); const status = ref(String(route.query.status || '')); const exp = ref(String(route.query.exp || '')); const page = ref(1)
let tm: any; watch(qd, v => { clearTimeout(tm); tm = setTimeout(() => { q.value = v }, 300) })
const { data } = await useFetch<any>('/api/employees', { query: computed(() => ({ q: q.value || undefined, status: status.value || undefined, exp: exp.value || undefined, page: page.value })), headers: useRequestHeaders(['cookie']), watch: [q, status, exp, page] })
watch([q, status, exp], () => { page.value = 1 })
const pages = computed(() => Math.max(1, Math.ceil((data.value?.total ?? 0) / 25)))
const nm = (r: any) => (locale.value === 'ar' && r.name_ar ? r.name_ar : r.name_en)
const fmt = (d: string | null) => (d ? d.slice(8, 10) + '/' + d.slice(5, 7) + '/' + d.slice(0, 4) : '—')
const near = (r: any) => [r.passport_expiry, r.emirates_id_expiry, r.visa_expiry].filter(Boolean).sort()[0] || null
const days = (d: string) => Math.round((new Date(d).getTime() - Date.now()) / 86400000)
const cls = (d: string | null) => (!d ? 't-gray' : days(d) < 0 ? 't-bad' : days(d) <= 60 ? 't-warn' : 't-ok')
const docs = (r: any) => { const d = near(r); return !d ? 'none' : days(d) < 0 ? 'expired' : days(d) <= 60 ? 'soon' : 'valid' }
const showForm = ref(false)
const { data: me } = useNuxtData('me')
async function saved(fn: string) { showForm.value = false; await navigateTo(localePath('/employees/' + fn)) }
const chips = [['', 'all'], ['active', 'active'], ['leave', 'leave'], ['ended', 'ended']]
</script>
<template>
  <div>
    <div class="top"><div><h1><UIcon name="i-lucide-users" class="ic" />{{ t('emp.title') }}</h1><div class="sub" data-testid="total">{{ t('emp.total') }}: {{ data?.total }}</div></div>
      <div class="row"><a class="btn o" href="/api/employees/export" data-testid="export-xlsx"><UIcon name="i-lucide-file-spreadsheet" class="ic" />{{ t('emp.export') }}</a><button v-if="me?.role === 'office'" class="btn" data-testid="new-emp" @click="showForm = true"><UIcon name="i-lucide-user-plus" class="ic" />{{ t('form.newbtn') }}</button><input v-model="qd" class="search" :placeholder="t('emp.search')" data-testid="search" autocomplete="off"></div></div>
    <div v-if="exp" class="chips"><span class="chip on" data-testid="exp-filter" @click="exp = ''">{{ t('emp.filter') }}: {{ t('dash.' + (exp === 'expired' ? 'expired' : 'expiring' + exp)) }} ✕</span></div>
    <div class="chips"><span v-for="c in chips" :key="c[0]" class="chip" :class="{ on: status === c[0] }" :data-testid="'chip-' + (c[0] || 'all')" @click="status = c[0] ?? ''">{{ t('emp.' + c[1]) }}</span></div>
    <div class="card" style="padding:0"><div class="tw"><table class="emp cards">
      <tr><th>{{ t('emp.emp') }}</th><th>{{ t('emp.file') }}</th><th>{{ t('emp.job') }}</th><th>{{ t('emp.place') }}</th><th>{{ t('emp.nationality') }}</th><th>{{ t('emp.nearest') }}</th><th>{{ t('emp.docs') }}</th><th>{{ t('emp.status') }}</th></tr>
      <tr v-for="r in data?.rows" :key="r.file_no" class="c" data-testid="row" @click="navigateTo(localePath('/employees/' + r.file_no))">
        <td><span class="av">{{ nm(r)[0] }}</span>{{ nm(r) }}</td><td :data-label="t('emp.file')">{{ r.file_no }} <span v-if="/^T/i.test(r.file_no || '')" class="tag t-warn" data-testid="test-badge">TEST</span></td><td :data-label="t('emp.job')">{{ r.job_title }}</td><td :data-label="t('emp.place')">{{ locale === 'ar' ? r.work_place_ar : r.work_place_en }}</td><td :data-label="t('emp.nationality')">{{ r.nationality }}</td>
        <td :data-label="t('emp.nearest')"><span class="tag" :class="cls(near(r))" dir="ltr">{{ fmt(near(r)) }}</span></td><td :data-label="t('emp.docs')" :data-testid="'docs-' + r.file_no">{{ t('docs.' + docs(r)) }}</td><td :data-label="t('emp.status')">{{ t('emp.' + r.status) }}</td></tr>
      <tr v-if="!data?.rows?.length"><td colspan="8">{{ t('emp.none') }}</td></tr>
    </table></div>
    <div class="pg"><button class="btn o s" :disabled="page <= 1" @click="page--">{{ t('emp.prev') }}</button><span>{{ page }} / {{ pages }}</span><button class="btn o s" :disabled="page >= pages" @click="page++">{{ t('emp.next') }}</button></div></div>
    <EmployeeForm v-if="showForm" @saved="saved" @close="showForm = false" />
  </div>
</template>
