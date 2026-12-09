<script setup lang="ts">
const { t, te } = useI18n()
// Audit times are stored as Dubai wall-clock (dubaiToday() everywhere); render the text as-is with a GST label, no Date/timezone math.
const fmtAt = (s: string) => { const m = /^(\d{4})-(\d{2})-(\d{2})[T ](\d{2}):(\d{2})/.exec(String(s || '')); return m ? `${m[3]}/${m[2]}/${m[1]} ${m[4]}:${m[5]} GST` : String(s || '') }
const act = (a: string) => (te('act.' + a) ? t('act.' + a) : a)
const q = ref(''); const page = ref(1)
const { data } = await useFetch<any>('/api/audit', { query: computed(() => ({ q: q.value || undefined, page: page.value })), headers: useRequestHeaders(['cookie']), watch: [q, page] })
watch(q, () => { page.value = 1 })
const pages = computed(() => Math.max(1, Math.ceil((data.value?.total ?? 0) / 50)))
</script>
<template>
  <div><div class="top"><div><h1><UIcon name="i-lucide-history" class="ic" />{{ t('set.audit') }}</h1><div class="sub" data-testid="audit-total">{{ t('emp.total') }}: {{ data?.total }}</div></div><div class="row"><input v-model="q" class="search" :placeholder="t('set.auditSearch')" data-testid="audit-q"></div></div>
    <div class="card" style="padding:0"><div class="tw"><table>
      <tr><th>{{ t('set.when') }}</th><th>{{ t('login.username') }}</th><th>{{ t('set.action') }}</th><th>{{ t('set.entity') }}</th><th>{{ t('set.detail') }}</th></tr>
      <tr v-for="r in data?.rows" :key="r.id" data-testid="audit-row"><td dir="ltr" style="text-align:start">{{ fmtAt(r.at) }}</td><td>{{ r.username || '—' }}</td><td :title="r.action">{{ act(r.action) }}<span style="display:none">{{ r.action }}</span></td><td>{{ r.entity }} {{ r.entity_id }}</td><td>{{ r.detail }}</td></tr>
    </table></div>
    <div class="pg"><button class="btn o s" :disabled="page <= 1" @click="page--">{{ t('emp.prev') }}</button><span>{{ page }} / {{ pages }}</span><button class="btn o s" :disabled="page >= pages" @click="page++">{{ t('emp.next') }}</button></div></div>
  </div>
</template>
