<script setup lang="ts">
const { locale } = useI18n(); const ar = computed(() => locale.value === 'ar')
const { data, refresh } = await useFetch<any>('/api/health', { headers: useRequestHeaders(['cookie']) })
const fmt = (s: string | null) => { if (!s) return ar.value ? 'لم يتم بعد' : 'Never'; const d = new Date(s); const p = (n: number) => String(n).padStart(2, '0'); return `${p(d.getDate())}/${p(d.getMonth() + 1)}/${d.getFullYear()} ${p(d.getHours())}:${p(d.getMinutes())}` }
</script>
<template>
  <div><div class="top"><div><h1><UIcon name="i-lucide-heart-pulse" class="ic" />{{ ar ? 'حالة النظام' : 'System health' }}</h1></div><button class="btn o" data-testid="hl-refresh" @click="refresh()">{{ ar ? 'تحديث' : 'Refresh' }}</button></div>
    <div v-if="data" class="card" data-testid="health">
      <table><tbody>
        <tr><td>{{ ar ? 'قاعدة البيانات' : 'Database' }}</td><td data-testid="hl-db"><strong>{{ data.db === 'ok' ? (ar ? 'تعمل' : 'OK') : (ar ? 'لا تعمل' : 'Down') }}</strong> <span class="sub" dir="ltr">{{ data.ms }} ms</span></td></tr>
        <tr><td>{{ ar ? 'الجداول' : 'Tables' }}</td><td data-testid="hl-tables"><strong>{{ data.missing.length ? (ar ? 'ناقص: ' : 'Missing: ') + data.missing.join(', ') : (ar ? 'كاملة' : 'All present') }}</strong></td></tr>
        <tr><td>{{ ar ? 'الموظفون' : 'Employees' }}</td><td dir="ltr" style="text-align:start">{{ data.employees.total }} ({{ ar ? 'على رأس العمل' : 'active' }} {{ data.employees.active }})</td></tr>
        <tr><td>{{ ar ? 'الخطابات' : 'Letters' }}</td><td dir="ltr" style="text-align:start">{{ data.letters.total }} ({{ ar ? 'صادرة' : 'issued' }} {{ data.letters.issued }}, {{ ar ? 'مسودات' : 'drafts' }} {{ data.letters.draft }})</td></tr>
        <tr><td>{{ ar ? 'آخر نسخة احتياطية' : 'Last backup download' }}</td><td dir="ltr" style="text-align:start" data-testid="hl-backup">{{ fmt(data.last_backup) }}</td></tr>
      </tbody></table></div>
  </div>
</template>
