<script setup lang="ts">
import { typeLabel } from '../../shared/letters'
const { t, locale } = useI18n(); const localePath = useLocalePath()
const { data } = await useFetch<any>('/api/dashboard', { headers: useRequestHeaders(['cookie']) })
const today = new Date().toLocaleDateString('en-GB')
const fmt = (d: string) => d.slice(8, 10) + '/' + d.slice(5, 7) + '/' + d.slice(0, 4)
const nm = (r: any) => (locale.value === 'ar' && r.name_ar ? r.name_ar : r.name_en)
const k = computed(() => [
  ['employees', '', data.value?.employees, 'users', ''], ['expired', 'bad', data.value?.expired, 'file-x', 'exp=expired'], ['expiring60', 'warn', data.value?.expiring60, 'hourglass', 'exp=60'],
  ['onLeave', 'ok', data.value?.onLeave, 'plane', 'status=leave'], ['within30', 'bad', data.value?.expiring30, 'alarm-clock', 'exp=30']])
const go = (q: string) => navigateTo(localePath('/employees') + (q ? '?' + q : ''))
const route = useRoute()
const d = String(route.query.d || '1')
const qa = [['form.new', 'user-plus', '/employees?new=1'], ['letters.new', 'file-plus', '/letters/new'], ['requests.new', 'clipboard-plus', '/requests/new'], ['nav.reports', 'bar-chart-3', '/reports']]
const alerts = computed(() => {
  const a: any[] = []
  if (data.value?.expired > 0) a.push({ k: 'expired', cls: 'bad', icon: 'file-x', n: data.value.expired, tx: t('dash.expired'), to: localePath('/employees') + '?exp=expired' })
  if (data.value?.expiring30 > 0) a.push({ k: 'exp30', cls: 'warn', icon: 'alarm-clock', n: data.value.expiring30, tx: t('dash.within30'), to: localePath('/employees') + '?exp=30' })
  if (data.value?.pending?.length) a.push({ k: 'pend', cls: 'warn', icon: 'clipboard-list', n: data.value.pending.length, tx: t('dash.needsAction'), to: localePath('/requests') })
  return a
})
</script>
<template>
  <div :class="'dv dv' + d">
    <div class="top"><div><h1><UIcon name="i-lucide-layout-dashboard" class="ic" />{{ t('dash.title') }}</h1><div class="sub">{{ today }} · {{ t('dash.sub') }}</div></div></div>
    <div v-if="d !== '1'" class="qa" data-testid="quick"><NuxtLink v-for="a in qa" :key="a[0]" :to="localePath(a[2])" class="btn o" :data-testid="'qa-' + a[0]"><UIcon :name="'i-lucide-' + a[1]" class="ic" />{{ t(a[0]) }}</NuxtLink></div>
    <div class="row phone-dash-stats" style="margin-bottom:16px">
      <div v-for="c in k" :key="c[0]" class="card kpi c" :class="c[1]" :data-testid="'kpi-' + c[0]" role="link" tabindex="0" @click="go(c[4])" @keyup.enter="go(c[4])"><span><UIcon :name="'i-lucide-' + c[3]" class="ic" />{{ t('dash.' + c[0]) }}</span><b :data-testid="'card-' + c[0]">{{ c[2] }}</b></div>
    </div>
    <div v-if="alerts.length" class="alerts" data-testid="alerts">
      <div v-for="a in alerts" :key="a.k" class="alert" :class="a.cls" :data-testid="'alert-' + a.k">
        <UIcon :name="'i-lucide-' + a.icon" class="ic" />
        <div class="altx"><b>{{ a.n }}</b><span>{{ a.tx }}</span></div>
        <NuxtLink :to="a.to" class="btn s o" data-testid="alert-btn">{{ t('dash.view') }}</NuxtLink>
      </div>
    </div>
    <div class="dashgrid">
    <div v-if="data?.pending?.length" class="card" style="padding:0;margin-bottom:22px"><div class="tw phone-stack-table"><table><tbody>
      <tr><th colspan="3" data-testid="needs-title">{{ t('dash.needsAction') }}</th></tr>
      <tr v-for="r in data.pending" :key="r.id" data-testid="needs-row" @click="navigateTo(localePath('/requests/' + r.id))">
        <td><span class="av">{{ r.employee_name[0] }}</span>{{ r.employee_name }}</td><td>{{ typeLabel(r.type, locale) }}</td><td><span class="tag" :class="r.approval === 'returned' ? 'bad' : 'warn'" :data-testid="'needs-' + r.approval">{{ t('dash.' + r.approval) }}</span></td></tr>
    </tbody></table></div></div>
    <div class="card kpi warn c" style="margin-bottom:22px" data-testid="kpi-within90" role="link" tabindex="0" @click="go('exp=90')"><span>{{ t('dash.within90') }}</span><b>{{ data?.expiring90 }}</b></div>
    <h3><UIcon name="i-lucide-radar" class="ic" />{{ t('dash.radar') }}</h3>
    <div class="card radcard"><div class="tw phone-stack-table"><table><tbody>
      <tr v-for="r in data?.radar" :key="r.file_no + r.kind" class="c" data-testid="radar-row" @click="navigateTo(localePath('/employees/' + r.file_no))">
        <td><span class="av">{{ nm(r)[0] }}</span>{{ nm(r) }}</td><td>{{ t('dash.' + r.kind) }}</td><td dir="ltr">{{ fmt(r.d) }}</td><td>{{ r.n }} {{ t('dash.days') }}</td></tr>
      <tr v-if="!data?.radar?.length"><td>{{ t('dash.none') }}</td></tr>
    </tbody></table></div></div>
    </div>
  </div>
</template>
