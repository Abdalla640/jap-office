<script setup lang="ts">
const { locale } = useI18n(); const ar = computed(() => locale.value === 'ar')
const q = ref('')
const { data } = await useFetch<any[]>('/api/leave/balances', { query: computed(() => ({ q: q.value || undefined })), headers: useRequestHeaders(['cookie']), watch: [q] })
</script>
<template>
  <div><div class="top"><div><h1><UIcon name="i-lucide-calendar-days" class="ic" />{{ ar ? 'الإجازات' : 'Leave' }}</h1><div class="sub">{{ ar ? 'الرصيد 60 يومًا من 01/01/2026 ناقص الإجازات المدفوعة المعتمدة. يوم السفر ويوم العودة أيام عمل. الحد 90 يومًا كل سنتين.' : '60 days from 01/01/2026 minus approved paid leave. Travel and return days are working days. Maximum 90 days in two years.' }}</div></div>
    <input v-model="q" data-testid="lv-search" :placeholder="ar ? 'بحث بالاسم أو رقم الملف' : 'Search by name or file number'" style="max-width:280px"></div>
    <div class="card" style="padding:0"><div class="tw"><table>
      <tr><th>{{ ar ? 'رقم الملف' : 'File no.' }}</th><th>{{ ar ? 'الموظف' : 'Employee' }}</th><th>{{ ar ? 'المستخدم' : 'Used' }}</th><th>{{ ar ? 'الرصيد' : 'Balance' }}</th><th>{{ ar ? 'آخر سنتين' : 'Last 2 years' }}</th><th>{{ ar ? 'الطلبات' : 'Requests' }}</th></tr>
      <tr v-for="r in data" :key="r.file_no" data-testid="lv-row"><td>{{ r.file_no }}</td><td>{{ ar ? (r.name_ar || r.name_en) : r.name_en }}</td><td>{{ r.used }}</td><td><b>{{ r.balance }}</b></td><td>{{ r.total2y }} / 90</td><td>{{ r.requests }}</td></tr>
    </table></div></div>
  </div>
</template>
