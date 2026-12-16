<script setup lang="ts">
import { typeLabel } from '../../shared/letters'
const { t, locale } = useI18n()
const localePath = useLocalePath()
const q = ref('')
const res = ref<any>(null)
const loading = ref(false)
const barFocus = ref(false)
const pal = ref(false)
const idx = ref(0)
let timer: any = null
const groups = computed(() => {
  const r = res.value || { employees: [], letters: [], payroll: [] }
  const g: any[] = []
  if (r.employees?.length) g.push({ key: 'employees', rows: r.employees.map((e: any) => ({ icon: 'user', main: (locale.value === 'ar' && e.name_ar ? e.name_ar : e.name_en) || e.file_no, sub: e.file_no + (e.job_title ? ' · ' + e.job_title : ''), to: localePath('/employees/' + e.file_no) })) })
  if (r.letters?.length) g.push({ key: 'letters', rows: r.letters.map((l: any) => ({ icon: 'file-text', main: (l.ref_no || '#' + l.id) + ' — ' + typeLabel(l.type, locale.value), sub: l.employee_name, to: localePath('/letters/' + l.id) })) })
  if (r.vehicles?.length) g.push({ key: 'vehicles', rows: r.vehicles.map((v: any) => ({ icon: 'car', main: v.plate_code + ' ' + v.plate_no + ' — ' + (v.make || '') + ' ' + (v.model || ''), sub: v.user_name || v.chassis || '', to: localePath('/garage') })) })
  if (r.notices?.length) g.push({ key: 'notices', rows: r.notices.map((n: any) => ({ icon: 'bell', main: locale.value === 'ar' ? n.title_ar : n.title_en, sub: '', to: localePath(n.link || '/') })) })
  if (r.payroll?.length) g.push({ key: 'payroll', rows: r.payroll.map((p: any) => ({ icon: 'banknote', main: (locale.value === 'ar' && p.name_ar ? p.name_ar : p.name_en) || p.employee_id, sub: p.month + ' · ' + p.amount, to: localePath('/payroll') + '?month=' + p.month })) })
  return g
})
const flat = computed(() => groups.value.flatMap(g => g.rows))
const empty = computed(() => !!res.value && !flat.value.length && q.value.trim().length >= 2)
watch(q, v => { clearTimeout(timer); idx.value = 0; if (!v || v.trim().length < 2) { res.value = null; return } timer = setTimeout(run, 250) })
async function run() { loading.value = true; try { res.value = await $fetch('/api/search', { query: { q: q.value.trim() } }) } catch { res.value = { employees: [], letters: [], payroll: [] } } loading.value = false }
function openPal() { pal.value = true; nextTick(() => (document.querySelector('#gspal input') as HTMLInputElement | null)?.focus()) }
function closeAll() { pal.value = false; barFocus.value = false; (document.activeElement as HTMLElement | null)?.blur?.() }
function go(r: any) { if (!r) return; const to = r.to; closeAll(); q.value = ''; res.value = null; navigateTo(to) }
function onKey(e: KeyboardEvent) {
  if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') { e.preventDefault(); if (pal.value) closeAll(); else openPal() }
  else if (e.key === 'Escape' && (pal.value || barFocus.value)) closeAll()
}
onMounted(() => window.addEventListener('keydown', onKey))
onBeforeUnmount(() => window.removeEventListener('keydown', onKey))
function navKeys(e: KeyboardEvent) {
  if (e.key === 'ArrowDown' && flat.value.length) { e.preventDefault(); idx.value = (idx.value + 1) % flat.value.length }
  else if (e.key === 'ArrowUp' && flat.value.length) { e.preventDefault(); idx.value = (idx.value - 1 + flat.value.length) % flat.value.length }
  else if (e.key === 'Enter') { e.preventDefault(); go(flat.value[idx.value]) }
}
</script>
<template>
  <div class="gsw">
    <div class="gsbar" data-testid="gs-bar" @focusin="barFocus = true" @focusout="barFocus = false">
      <UIcon name="i-lucide-search" class="ic" />
      <input v-model="q" data-testid="gs-input" :placeholder="t('gs.placeholder')" @keydown="navKeys">
      <kbd dir="ltr">Ctrl K</kbd>
      <div v-if="barFocus && (res || loading)" class="gsdrop" data-testid="gs-drop">
        <GsResults :groups="groups" :idx="idx" :loading="loading" :empty="empty" @pick="go" />
      </div>
    </div>
    <Teleport to="body">
      <div v-if="pal" id="gspal" class="gspal" data-testid="gs-pal" @click.self="closeAll">
        <div class="gspalb">
          <div class="gspali"><UIcon name="i-lucide-search" class="ic" /><input v-model="q" data-testid="gs-pal-input" :placeholder="t('gs.placeholder')" @keydown="navKeys"></div>
          <GsResults :groups="groups" :idx="idx" :loading="loading" :empty="empty" @pick="go" />
          <div class="gsfoot"><span><kbd>↑↓</kbd> {{ t('gs.hintNav') }}</span><span><kbd>Enter</kbd> {{ t('gs.hintOpen') }}</span><span><kbd>Esc</kbd> {{ t('gs.hintClose') }}</span></div>
        </div>
      </div>
    </Teleport>
  </div>
</template>
