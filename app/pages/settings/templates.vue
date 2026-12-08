<script setup lang="ts">
const { t, locale } = useI18n()
const { data: me } = useNuxtData('me')
const { data, refresh } = await useFetch<any[]>('/api/templates', { headers: useRequestHeaders(['cookie']) })
async function del(id: number) { await $fetch(`/api/templates/${id}`, { method: 'DELETE' }); await refresh() }
</script>
<template>
  <div><div class="top"><div><h1><UIcon name="i-lucide-file-stack" class="ic" />{{ t('set.templates') }}</h1><div class="sub">{{ t('set.templatesSub') }}</div></div></div>
    <div class="card" style="padding:0"><div class="tw"><table>
      <tr><th>{{ locale === 'ar' ? 'الاسم' : 'Name' }}</th><th>{{ t('letters.type') }}</th><th /></tr>
      <tr v-for="r in data" :key="r.id" data-testid="tpl-row"><td>{{ r.name }}</td><td>{{ r.type === 'manual_ar' ? (locale === 'ar' ? 'خطاب يدوي (عربي)' : 'Manual letter (Arabic)') : (locale === 'ar' ? 'خطاب يدوي (إنجليزي)' : 'Manual letter (English)') }}</td><td><button v-if="me?.role === 'office'" class="btn d s" data-testid="tpl-del" @click="del(r.id)">{{ locale === 'ar' ? 'حذف' : 'Delete' }}</button></td></tr>
      <tr v-if="!data?.length"><td colspan="3" class="sub">{{ locale === 'ar' ? 'لا توجد قوالب بعد. احفظ نص خطاب يدوي من داخل المحرر.' : 'No templates yet. Save the wording of a manual letter from inside the editor.' }}</td></tr>
    </table></div></div>
  </div>
</template>
