<script setup lang="ts">
import { fitCells } from '../../shared/fitcells'
const { t, locale } = useI18n()
const localePath = useLocalePath()
const switchLocalePath = useSwitchLocalePath()
const sbc = ref(false)
const sbToggle = () => { sbc.value = !sbc.value; document.body.classList.toggle('sbc', sbc.value); try { localStorage.setItem('sbc', sbc.value ? '1' : '0') } catch {} }
onMounted(() => { try { sbc.value = localStorage.getItem('sbc') === '1' } catch {}; document.body.classList.toggle('sbc', sbc.value) })
onBeforeUnmount(() => document.body.classList.remove('sbc'))
const FONTS = [{ id: '', n: 'Noto Sans Arabic' }, { id: 'fnt-plex', n: 'IBM Plex Arabic' }, { id: 'fnt-tajawal', n: 'Tajawal' }, { id: 'fnt-dubai', n: 'Dubai' }]
const fnt = ref(0)
const fontName = computed(() => FONTS[fnt.value].n)
function fntApply(i: number) { FONTS.forEach(f => f.id && document.documentElement.classList.remove(f.id)); if (FONTS[i].id) document.documentElement.classList.add(FONTS[i].id) }
function fntToggle() { fnt.value = (fnt.value + 1) % FONTS.length; fntApply(fnt.value); try { localStorage.setItem('jap-font', String(fnt.value)) } catch {} }
onMounted(() => { try { fnt.value = Math.min(FONTS.length - 1, parseInt(localStorage.getItem('jap-font') || '0') || 0) } catch {}; fntApply(fnt.value) })
const route = useRoute()
const other = computed(() => (locale.value === 'ar' ? 'en' : 'ar'))
useHead({ htmlAttrs: { lang: locale, dir: computed(() => (locale.value === 'ar' ? 'rtl' : 'ltr')) } })
const { data: me, refresh: refreshMe } = await useFetch('/api/auth/me', { key: 'me', getCachedData: (k, nuxt) => import.meta.server ? undefined : nuxt.payload.data[k] })
onMounted(() => refreshMe())
// Dark mode (his Dec 9 list, item 4): per-device toggle in sidebar
useHead({ script: [{ innerHTML: "/* Light is the default theme; dark only via toggle (jap-dark=1) */try{if(localStorage.getItem('jap-dark')==='1')document.documentElement.classList.add('dark');document.documentElement.dataset.theme=localStorage.getItem('jap-theme')||'clean';var F=['','fnt-plex','fnt-tajawal','fnt-dubai'],i=parseInt(localStorage.getItem('jap-font')||'0')||0;if(F[i])document.documentElement.classList.add(F[i])}catch(e){}" }] })
const dark = ref(false)
onMounted(() => { try { dark.value = localStorage.getItem('jap-dark') === '1' } catch { dark.value = false }; document.documentElement.classList.toggle('dark', dark.value) })
function toggleDark() { dark.value = !dark.value; localStorage.setItem('jap-dark', dark.value ? '1' : '0'); document.documentElement.classList.toggle('dark', dark.value) }
const items = computed(() => [...((me.value as any)?.role === 'manager' ? [['/manager', 'manager', 'work-rounded']] : []), ...((me.value as any)?.role === 'office' ? [['/office-mail-review', 'officemail', 'mail-rounded']] : []), ['', 'dashboard', 'dashboard-rounded'], ['/employees', 'employees', 'group-rounded'], ['/letters', 'letters', 'description-rounded'], ['/requests', 'requests', 'assignment-rounded'], ['/eos', 'eos', 'calculate-rounded'], ['/payroll', 'payroll', 'payments-rounded'], ['/insurance', 'insurance', 'health-and-safety-rounded'], ['/garage', 'garage', 'garage-rounded'], ['/company-entry', 'companyEntry', 'business-rounded'], ['/reports', 'reports', 'monitoring-rounded'], ['/settings', 'settings', 'settings-rounded']])
const on = (p: string) => (p === '' ? route.path.replace(/\/$/, '') === '/' + locale.value : route.path.startsWith('/' + locale.value + p))
const open = ref(false)
// Clear localized tab title per section (no staff identifiers), matching the nav items.
const titleMap: [string, string][] = [['/manager', 'manager'], ['', 'dashboard'], ['/employees', 'employees'], ['/letters', 'letters'], ['/requests', 'requests'], ['/eos', 'eos'], ['/payroll', 'payroll'], ['/insurance', 'insurance'], ['/garage', 'garage'], ['/company-entry', 'companyEntry'], ['/reports', 'reports'], ['/settings', 'settings'], ['/leave', 'leave'], ['/papers', 'papers'], ['/hr-documents', 'hrdocs'], ['/office-mail-review', 'officemail']]
const headTitle = computed(() => {
  const base = route.path.replace(/\/$/, '')
  const m = titleMap.find(([p]) => (p === '' ? base === '/' + locale.value : base.startsWith('/' + locale.value + p)))
  return m ? (m[1] === 'manager' ? (locale.value === 'ar' ? 'لوحة المدير' : 'Manager Dashboard') : t('nav.' + m[1])) : 'JAP'
})
useHead({ title: headTitle })
watch(() => route.fullPath, () => { open.value = false; nextTick(() => setTimeout(() => fitCells(document), 350)) })
onMounted(() => { setTimeout(() => fitCells(document), 350); window.addEventListener('resize', () => fitCells(document)) })
async function logout() { await $fetch('/api/auth/logout', { method: 'POST' }); await navigateTo(localePath('/login')) }
</script>
<template>
  <div class="mbar"><button class="menu-btn" data-testid="menu" :aria-label="t('nav.menu')" :aria-expanded="open" @click="open = !open"><UIcon name="i-material-symbols-menu-rounded" class="ic" /><span>{{ t('nav.menu') }}</span></button><div class="mbrand"><img src="/logo.png" alt="JAP"><div class="mbrand-t"><b>مكتب قصر جبل علي</b><span dir="ltr">JEBEL ALI PALACE OFFICE</span></div></div></div>
  <div class="scrim" :class="{ open }" data-testid="scrim" @click="open = false" />
  <aside data-testid="sidebar" :class="{ open }">
    <div class="logo"><img src="/logo.png" alt="JAP"></div>
    <div class="brandline">{{ locale === 'ar' ? 'الموارد البشرية - مكتب قصر جبل علي' : 'Human Resources - Jebel Ali Palace Office' }}</div>

    <template v-if="me">
      <div class="navs"><NuxtLink v-for="i in items" :key="i[0]" :to="localePath(i[0] || '/')" class="nav" :class="{ on: on(i[0] ?? '') }" style="text-decoration:none;color:inherit"><UIcon :name="'i-material-symbols-' + i[2]" class="ic" />{{ i[1] === 'manager' ? (locale === 'ar' ? 'لوحة المدير' : 'Manager Dashboard') : t('nav.' + i[1]) }}</NuxtLink></div>
    </template>
    <div class="sp" />
    <div class="side-foot"><div v-if="me" class="nav" style="cursor:pointer" :data-tip="t('nav.logout')" @click="logout"><UIcon name="i-material-symbols-logout-rounded" class="ic" />{{ t('nav.logout') }} ({{ me.username }})</div>
    <div class="user">{{ t('internal') }}</div>
    <div class="side-tools"><button class="icbtn" data-testid="sb-toggle" :data-tip="t('nav.collapse')" @click="sbToggle"><UIcon name="i-lucide-panel-left" class="ic" /></button><NuxtLink :to="switchLocalePath(other)" class="icbtn" data-testid="lang" :data-tip="t('lang')"><b>{{ locale === 'ar' ? 'EN' : 'ع' }}</b></NuxtLink><button class="icbtn" data-testid="font-toggle" :data-tip="t('font.label') + ': ' + fontName" @click="fntToggle"><UIcon name="i-lucide-type" class="ic" /></button><button class="icbtn" data-testid="dark-toggle" :data-tip="dark ? t('lightMode') : t('darkMode')" @click="toggleDark"><UIcon :name="dark ? 'i-lucide-sun' : 'i-lucide-moon'" class="ic" /></button></div></div>
  </aside>
  <NotifBell v-if="me?.role === 'office'" />
  <main><div class="gbar"><GlobalSearch /></div><slot /><div v-if="!route.path.includes('/garage')" class="wm">{{ t('rights') }}</div></main>
</template>

<style scoped>
main :deep(.top) { padding-inline-end: 60px }
</style>
