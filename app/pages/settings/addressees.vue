<script setup lang="ts">
const { t, locale } = useI18n()
const { data, refresh } = await useFetch<any[]>('/api/addressees', { headers: useRequestHeaders(['cookie']) })
const en = ref(''); const ar = ref(''); const err = ref('')
async function add() { err.value = ''; try { await $fetch('/api/addressees', { method: 'POST', body: { name_en: en.value, name_ar: ar.value } }); en.value = ''; ar.value = ''; await refresh() } catch { err.value = t('form.error') } }
async function del(id: number) { await $fetch(`/api/addressees/${id}`, { method: 'DELETE' }); await refresh() }
</script>
<template>
  <div><div class="top"><div><h1><UIcon name="i-lucide-building-2" class="ic" />{{ t('set.addressees') }}</h1><div class="sub">{{ t('set.addresseesSub') }}</div></div></div>
    <div class="card"><div class="row" style="gap:8px;align-items:end">
      <div><label>English</label><input v-model="en" data-testid="ad-en" autocomplete="off"></div>
      <div><label>العربية</label><input v-model="ar" dir="rtl" data-testid="ad-ar" autocomplete="off"></div>
      <button class="btn" data-testid="ad-add" :disabled="!en.trim() || !ar.trim()" @click="add">{{ locale === 'ar' ? 'إضافة' : 'Add' }}</button></div>
      <div v-if="err" class="err" data-testid="ad-err">{{ err }}</div></div>
    <div class="card" style="padding:0"><div class="tw"><table>
      <tr><th>English</th><th>العربية</th><th /></tr>
      <tr v-for="r in data" :key="r.id" data-testid="ad-row"><td>{{ r.name_en }}</td><td dir="rtl">{{ r.name_ar }}</td><td><button class="btn o s" data-testid="ad-del" @click="del(r.id)">{{ locale === 'ar' ? 'حذف' : 'Delete' }}</button></td></tr>
      <tr v-if="!data?.length"><td colspan="3" class="sub">{{ locale === 'ar' ? 'لا توجد جهات محفوظة بعد.' : 'No saved addressees yet.' }}</td></tr>
    </table></div></div>
  </div>
</template>
