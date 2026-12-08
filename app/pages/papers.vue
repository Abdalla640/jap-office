<script setup lang="ts">
const { locale } = useI18n(); const ar = computed(() => locale.value === 'ar')
const today = new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Dubai' })
const date = ref(today)
const { data, refresh } = await useFetch<any[]>('/api/papers/day', { query: computed(() => ({ date: date.value })), headers: useRequestHeaders(['cookie']), watch: [date] })
const dm = computed(() => date.value ? date.value.split('-').reverse().join('/') : '')
</script>
<template>
  <div><div class="top"><div><h1><UIcon name="i-lucide-files" class="ic" />{{ ar ? 'ورق اليوم' : 'Papers of the day' }}</h1><div class="sub">{{ ar ? 'كل الأوراق الصادرة في هذا اليوم في ملف PDF واحد (نسخة المكتب).' : 'Every paper issued on this day in one PDF (office copy).' }}</div></div>
    <div style="display:flex;gap:8px;align-items:center"><DatePick v-model="date" testid="p-date" /><a v-if="data?.length" class="btn" data-testid="dl" :href="'/api/papers/day-pdf?date=' + date" target="_blank">{{ ar ? 'تحميل PDF' : 'Download PDF' }}</a></div></div>
    <div class="card" style="padding:0"><div class="tw"><table>
      <tr><th>{{ ar ? 'الرقم المرجعي' : 'Ref' }}</th><th>{{ ar ? 'النوع' : 'Type' }}</th><th>{{ ar ? 'الموظف' : 'Employee' }}</th></tr>
      <tr v-for="r in data" :key="r.id" data-testid="p-row"><td dir="ltr">{{ r.ref_no }}</td><td>{{ ar ? r.type_ar : r.type_en }}</td><td>{{ r.employee_file_no }} - {{ r.employee_name }}</td></tr>
      <tr v-if="!data?.length"><td colspan="3" data-testid="p-empty" class="sub">{{ ar ? 'لا أوراق في هذا اليوم' : 'No papers on this day' }}</td></tr>
    </table></div></div>
  </div>
</template>
