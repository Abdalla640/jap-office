<script setup lang="ts">
import { THEMES, DEFAULT_THEME } from '../../../shared/themes'
const { t } = useI18n(); const localePath = useLocalePath()
const items = [['users', '/settings/users', 'user-cog'], ['password', '/settings/password', 'key-round'], ['audit', '/settings/audit', 'history'], ['templates', '/settings/templates', 'file-stack'], ['addressees', '/settings/addressees', 'building-2'], ['backup', '/settings/backup', 'database-backup'], ['health', '/settings/health', 'heart-pulse'], ['import', '/settings/import', 'file-up'], ['letterhead', '/settings/letterhead', 'image'], ['hrdocs', '/settings/hr-documents', 'mail-x']]
const { data: last, refresh } = await useFetch<any>('/api/undo', { headers: useRequestHeaders(['cookie']) })
const { locale: lc } = useI18n(); const busy = ref(false)
const what = (a: string) => ({ employee_update: lc.value === 'ar' ? 'تعديل موظف' : 'Employee edit', addressee_save: lc.value === 'ar' ? 'إضافة جهة' : 'Addressee added', addressee_delete: lc.value === 'ar' ? 'حذف جهة' : 'Addressee deleted' } as any)[a] || a
async function undo() { busy.value = true; try { await $fetch('/api/undo', { method: 'POST' }); await refresh() } finally { busy.value = false } }
// Theme gallery: default sample 2 Clean White, light by default; choice remembered per user.
const theme = ref<string>(DEFAULT_THEME)
const dark = ref(false)
onMounted(() => {
  try { theme.value = localStorage.getItem('jap-theme') || DEFAULT_THEME; dark.value = localStorage.getItem('jap-dark') === '1' } catch {}
  document.documentElement.dataset.theme = theme.value
  document.documentElement.classList.toggle('dark', dark.value)
})
function applyTheme(id: string) {
  theme.value = id
  document.documentElement.dataset.theme = id
  try { localStorage.setItem('jap-theme', id) } catch {}
}
function toggleDark() {
  dark.value = !dark.value
  document.documentElement.classList.toggle('dark', dark.value)
  try { localStorage.setItem('jap-dark', dark.value ? '1' : '0') } catch {}
}
</script>
<template>
  <div><div class="top"><div><h1><UIcon name="i-lucide-settings" class="ic" />{{ t('nav.settings') }}</h1></div></div>
    <div class="card" data-testid="theme-gallery">
      <div style="display:flex;align-items:center;justify-content:space-between;gap:12px;flex-wrap:wrap">
        <div><h3 style="margin:0"><UIcon name="i-lucide-palette" class="ic" />{{ lc === 'ar' ? 'تصميم الموقع' : 'Site design' }}</h3>
        <span class="sub">{{ lc === 'ar' ? 'اختر التصميم ويُطبَّق فورًا ويُحفَظ لحسابك على هذا الجهاز' : 'Pick a design — it applies instantly and is remembered for you on this device' }}</span></div>
        <button class="btn o" data-testid="theme-dark-toggle" @click="toggleDark"><UIcon :name="dark ? 'i-lucide-sun' : 'i-lucide-moon'" class="ic" />{{ dark ? (lc === 'ar' ? 'الوضع الفاتح' : 'Light mode') : (lc === 'ar' ? 'الوضع الداكن' : 'Dark mode') }}</button>
      </div>
      <div class="theme-grid">
        <div v-for="(th, idx) in THEMES" :key="th.id" class="card theme-card" :class="{ sel: theme === th.id, featured: idx < 3 }" :data-testid="'theme-' + th.id" @click="applyTheme(th.id)">
          <div class="theme-prev" :style="{ background: th.bg, '--tp-acc2': th.acc2 }">
            <div class="tp-side" :style="{ background: th.side }"><i class="on" /><i /><i /><i /></div>
            <div class="tp-body">
              <div class="tp-kpi"><i :style="{ background: th.card, border: '1px solid ' + th.acc2 }" /><i :style="{ background: th.card, border: '1px solid ' + th.acc2 }" /><i :style="{ background: th.card, border: '1px solid ' + th.acc2 }" /></div>
              <div class="tp-row" :style="{ background: th.card }" /><div class="tp-row" :style="{ background: th.card, width: '72%' }" />
              <div class="tp-btn" :style="{ background: th.acc }" />
            </div>
          </div>
          <div class="theme-meta">
            <h3>{{ lc === 'ar' ? th.ar : th.en }}<span v-if="idx < 3" class="theme-badge">{{ lc === 'ar' ? 'الأصلي ' + (idx + 1) : 'Original ' + (idx + 1) }}</span><span v-if="theme === th.id" class="theme-badge">{{ lc === 'ar' ? 'التصميم الحالي' : 'Current' }}</span></h3>
            <span class="sub">{{ lc === 'ar' ? th.subAr : th.subEn }}</span>
            <div class="theme-swatches"><i :style="{ background: th.bg }" /><i :style="{ background: th.side }" /><i :style="{ background: th.acc }" /><i :style="{ background: th.acc2 }" /></div>
            <button class="btn" :class="{ o: theme === th.id }" :data-testid="'theme-apply-' + th.id" @click.stop="applyTheme(th.id)">{{ theme === th.id ? (lc === 'ar' ? 'مُطبَّق' : 'Applied') : (lc === 'ar' ? 'تطبيق التصميم' : 'Apply design') }}</button>
          </div>
        </div>
      </div>
    </div>
    <div class="card" data-testid="undo-card"><strong>{{ lc === 'ar' ? 'التراجع عن آخر تعديل' : 'Undo the last edit' }}</strong><div class="sub" data-testid="undo-what">{{ last ? what(last.action) + ' · ' + (last.entity_id || '') + ' · ' + (last.label || '') : (lc === 'ar' ? 'لا يوجد تعديل للتراجع عنه' : 'Nothing to undo') }}</div><button class="btn o" style="margin-top:8px" data-testid="undo-btn" :disabled="!last || busy" @click="undo">{{ lc === 'ar' ? 'تراجع' : 'Undo' }}</button></div>
    <div class="row"><NuxtLink v-for="i in items" :key="i[0]" :to="localePath(i[1]!)" class="card" style="text-decoration:none;color:inherit;min-width:220px" :data-testid="'set-' + i[0]"><h3><UIcon :name="'i-lucide-' + i[2]" class="ic" />{{ t('set.' + i[0]) }}</h3><span class="sub">{{ t('set.' + i[0] + 'Sub') }}</span></NuxtLink></div>
  </div>
</template>
