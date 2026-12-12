<script setup lang="ts">
// Office notifications bell: red unread counter, in-page popup (never a new tab), click opens the related file, permanent archive.
const { t, locale } = useI18n(); const localePath = useLocalePath()
const open = ref(false); const all = ref(false)
const { data, refresh } = await useFetch<any>('/api/notices', { key: 'notices', query: computed(() => ({ limit: all.value ? 500 : 30 })), headers: useRequestHeaders(['cookie']) })
let timer: any
onMounted(() => { timer = setInterval(() => refresh(), 60000) })
onBeforeUnmount(() => clearInterval(timer))
const rows = computed<any[]>(() => data.value?.rows || [])
const unread = computed<number>(() => data.value?.unread || 0)
const ar = computed(() => locale.value === 'ar')
function fmt(s: string) { const d = new Date(String(s).replace(' ', 'T')); return d.toLocaleString(ar.value ? 'ar-AE-u-nu-latn' : 'en-GB', { dateStyle: 'medium', timeStyle: 'short' }) }
async function go(n: any) {
  if (!n.read_at) { await $fetch('/api/notices/read', { method: 'POST', body: { id: n.id } }); await refresh() }
  open.value = false
  if (n.link) { const url = new URL(n.link, 'https://internal.invalid'); if (url.origin === 'https://internal.invalid') await navigateTo(localePath({ path: url.pathname, query: Object.fromEntries(url.searchParams) })) }
}
async function readAll() { await $fetch('/api/notices/read', { method: 'POST', body: {} }); await refresh() }
</script>
<template>
  <div class="nb" data-testid="notif-bell">
    <button class="nb-btn" data-testid="notif-btn" :aria-label="t('notif.title')"  :aria-expanded="open" @click="open = !open"><UIcon name="i-lucide-bell" class="ic" /><span v-if="unread" class="nb-badge" data-testid="notif-count">{{ unread > 99 ? '99+' : unread }}</span></button>
    <div v-if="open" class="nb-back" @click="open = false" />
    <div v-if="open" class="nb-panel" data-testid="notif-panel">
      <div class="nb-head"><b>{{ t('notif.title') }}</b><span class="nb-sp" /><button v-if="unread" class="nb-link" data-testid="notif-readall" @click="readAll">{{ t('notif.readAll') }}</button></div>
      <div class="nb-list">
        <div v-if="!rows.length" class="nb-empty">{{ t('notif.none') }}</div>
        <div v-for="n in rows" :key="n.id" class="nb-item" :class="{ un: !n.read_at }" :data-testid="'notif-' + n.id" @click="go(n)">
          <span v-if="!n.read_at" class="nb-dot" />
          <div class="nb-txt"><b>{{ ar ? n.title_ar : n.title_en }}</b><span class="nb-body">{{ ar ? n.body_ar : n.body_en }}</span><span class="nb-time">{{ fmt(n.created_at) }}</span></div>
        </div>
      </div>
      <div class="nb-foot"><button class="nb-link" data-testid="notif-archive" @click="all = !all">{{ all ? t('notif.recent') : t('notif.archive', { n: data?.total || 0 }) }}</button></div>
    </div>
  </div>
</template>
<style scoped>
.nb{position:fixed;top:14px;inset-inline-end:22px;z-index:60}
.nb-btn{position:relative;width:40px;height:40px;border-radius:50%;border:1px solid var(--line);background:#fff;display:flex;align-items:center;justify-content:center;cursor:pointer;color:#1c2b4a;box-shadow:0 1px 4px rgba(0,0,0,.08)}
:global(html.dark) .nb-btn{background:#1D2531;color:#E8E4D8}
.nb-badge{position:absolute;top:-4px;inset-inline-start:-4px;min-width:19px;height:19px;padding:0 5px;border-radius:10px;background:#d92d20;color:#fff;font-size:11px;font-weight:700;display:flex;align-items:center;justify-content:center;border:2px solid #fff}
.nb-back{position:fixed;inset:0;z-index:-1}
.nb-panel{position:absolute;top:48px;inset-inline-end:0;width:min(400px,calc(100vw - 24px));max-height:70vh;display:flex;flex-direction:column;background:#fff;border:1px solid var(--line);border-radius:12px;box-shadow:0 10px 30px rgba(0,0,0,.18);overflow:hidden}
:global(html.dark) .nb-panel{background:#1D2531}
.nb-head{display:flex;align-items:center;padding:12px 14px;border-bottom:1px solid var(--line)}
.nb-sp{flex:1}
.nb-link{background:none;border:0;color:#8a6d12;font-weight:600;cursor:pointer;font-size:13px}
.nb-list{overflow-y:auto;flex:1}
.nb-empty{padding:24px;text-align:center;color:var(--mut)}
.nb-item{display:flex;gap:8px;padding:12px 14px;border-bottom:1px solid var(--line);cursor:pointer;align-items:flex-start}
.nb-item:hover{background:rgba(184,150,46,.08)}
.nb-item.un{background:rgba(184,150,46,.12)}
.nb-dot{width:9px;height:9px;border-radius:50%;background:#1c6cf0;margin-top:6px;flex:none}
.nb-txt{display:flex;flex-direction:column;gap:3px;min-width:0}
.nb-txt b{font-size:14px}
.nb-body{font-size:12.5px;color:var(--mut);line-height:1.5}
.nb-time{font-size:11.5px;color:var(--mut)}
.nb-foot{padding:10px 14px;border-top:1px solid var(--line);text-align:center}
</style>
