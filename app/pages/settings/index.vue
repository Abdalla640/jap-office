<script setup lang="ts">
const { t } = useI18n(); const localePath = useLocalePath()
const items = [['users', '/settings/users', 'user-cog'], ['password', '/settings/password', 'key-round'], ['audit', '/settings/audit', 'history'], ['templates', '/settings/templates', 'file-stack'], ['addressees', '/settings/addressees', 'building-2'], ['backup', '/settings/backup', 'database-backup'], ['health', '/settings/health', 'heart-pulse'], ['import', '/settings/import', 'file-up'], ['letterhead', '/settings/letterhead', 'image'], ['hrdocs', '/settings/hr-documents', 'mail-x']]
const { data: last, refresh } = await useFetch<any>('/api/undo', { headers: useRequestHeaders(['cookie']) })
const { locale: lc } = useI18n(); const busy = ref(false)
const what = (a: string) => ({ employee_update: lc.value === 'ar' ? 'تعديل موظف' : 'Employee edit', addressee_save: lc.value === 'ar' ? 'إضافة جهة' : 'Addressee added', addressee_delete: lc.value === 'ar' ? 'حذف جهة' : 'Addressee deleted' } as any)[a] || a
async function undo() { busy.value = true; try { await $fetch('/api/undo', { method: 'POST' }); await refresh() } finally { busy.value = false } }
</script>
<template>
  <div class="phone-settings"><div class="top"><div><h1><UIcon name="i-lucide-settings" class="ic" />{{ t('nav.settings') }}</h1></div></div>
    <div class="card" data-testid="undo-card"><strong>{{ lc === 'ar' ? 'التراجع عن آخر تعديل' : 'Undo the last edit' }}</strong><div class="sub" data-testid="undo-what">{{ last ? what(last.action) + ' · ' + (last.entity_id || '') + ' · ' + (last.label || '') : (lc === 'ar' ? 'لا يوجد تعديل للتراجع عنه' : 'Nothing to undo') }}</div><button class="btn o" style="margin-top:8px" data-testid="undo-btn" :disabled="!last || busy" @click="undo">{{ lc === 'ar' ? 'تراجع' : 'Undo' }}</button></div>
    <div class="row phone-settings-links"><NuxtLink v-for="i in items" :key="i[0]" :to="localePath(i[1]!)" class="card" style="text-decoration:none;color:inherit;min-width:220px" :data-testid="'set-' + i[0]"><h3><UIcon :name="'i-lucide-' + i[2]" class="ic" />{{ t('set.' + i[0]) }}</h3><span class="sub">{{ t('set.' + i[0] + 'Sub') }}</span></NuxtLink></div>
  </div>
</template>
