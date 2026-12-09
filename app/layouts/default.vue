<script setup lang="ts">
import { fitCells } from '../../shared/fitcells'
const { t, locale } = useI18n()
const localePath = useLocalePath()
const switchLocalePath = useSwitchLocalePath()
const route = useRoute()
const other = computed(() => (locale.value === 'ar' ? 'en' : 'ar'))
useHead({ htmlAttrs: { lang: locale, dir: computed(() => (locale.value === 'ar' ? 'rtl' : 'ltr')) } })
const { data: me } = await useFetch('/api/auth/me', { key: 'me' })
// Dark mode (his Dec 9 list, item 4): per-device toggle in sidebar
useHead({ script: [{ innerHTML: "try{if(localStorage.getItem('jap-dark')==='1')document.documentElement.classList.add('dark')}catch(e){}" }] })
const dark = ref(false)
onMounted(() => { dark.value = localStorage.getItem('jap-dark') === '1' })
function toggleDark() { dark.value = !dark.value; localStorage.setItem('jap-dark', dark.value ? '1' : '0'); document.documentElement.classList.toggle('dark', dark.value) }
const items = [['', 'dashboard', 'layout-dashboard'], ['/employees', 'employees', 'users'], ['/letters', 'letters', 'file-text'], ['/requests', 'requests', 'clipboard-list'], ['/eos', 'eos', 'calculator'], ['/payroll', 'payroll', 'banknote'], ['/papers', 'papers', 'files'], ['/insurance', 'insurance', 'heart-pulse'], ['/reports', 'reports', 'bar-chart-3'], ['/settings', 'settings', 'settings']]
const on = (p: string) => (p === '' ? route.path.replace(/\/$/, '') === '/' + locale.value : route.path.startsWith('/' + locale.value + p))
const open = ref(false)
watch(() => route.fullPath, () => { open.value = false; nextTick(() => setTimeout(() => fitCells(document), 350)) })
onMounted(() => { setTimeout(() => fitCells(document), 350); window.addEventListener('resize', () => fitCells(document)) })
async function logout() { await $fetch('/api/auth/logout', { method: 'POST' }); await navigateTo(localePath('/login')) }
</script>
<template>
  <div class="mbar"><button data-testid="menu" :aria-label="t('nav.menu')" @click="open = !open"><UIcon name="i-lucide-menu" class="ic" /></button><div class="mbrand"><img src="/logo.png" alt="JAP"><div class="mbrand-t"><b>مكتب قصر جبل علي</b><span dir="ltr">JEBEL ALI PALACE OFFICE</span></div></div></div>
  <div class="scrim" :class="{ open }" data-testid="scrim" @click="open = false" />
  <aside data-testid="sidebar" :class="{ open }">
    <div class="logo"><img src="/logo.png" alt="JAP"></div>
    <div class="brandline">{{ locale === 'ar' ? 'الموارد البشرية - مكتب قصر جبل علي' : 'Human Resources - Jebel Ali Palace Office' }}</div>

    <template v-if="me">
      <div class="navs"><NuxtLink v-for="i in items" :key="i[0]" :to="localePath(i[0] || '/')" class="nav" :class="{ on: on(i[0] ?? '') }" style="text-decoration:none;color:inherit"><UIcon :name="'i-lucide-' + i[2]" class="ic" />{{ t('nav.' + i[1]) }}</NuxtLink></div>
    </template>
    <div class="sp" />
    <div class="side-foot"><div v-if="me" class="nav" style="cursor:pointer" @click="logout"><UIcon name="i-lucide-log-out" class="ic" />{{ t('nav.logout') }} ({{ me.username }})</div>
    <div class="user">{{ t('internal') }}</div>
    <div class="side-tools"><NuxtLink :to="switchLocalePath(other)" class="icbtn" data-testid="lang" :title="t('lang')"><b>{{ locale === 'ar' ? 'EN' : 'ع' }}</b></NuxtLink><button class="icbtn" data-testid="dark-toggle" :title="dark ? t('lightMode') : t('darkMode')" @click="toggleDark"><UIcon :name="dark ? 'i-lucide-sun' : 'i-lucide-moon'" class="ic" /></button></div></div>
  </aside>
  <main><slot /><div class="wm">{{ t('rights') }}</div></main>
</template>
