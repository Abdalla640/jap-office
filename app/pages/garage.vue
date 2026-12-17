<script setup lang="ts">
// الجراج (Abdullah 2026-12-16): professional vehicle cards; opening a vehicle
// shows a full copy of its Darb data, its mulkiya copy, user name and fuel
// option. Weekly Darb sync (OTP from office mail) refreshes the copy and
// notifies the office; payment only from the Darb wallet, on his order only.
import { expiryState, daysTo, syncDue, vehicleType, vehicleMatches } from '../../shared/garage'
const { t, locale } = useI18n()
const { data, refresh } = await useFetch<any>('/api/garage', { headers: useRequestHeaders(['cookie']) })
const { data: me } = useNuxtData('me')
const q = ref(''); const filter = ref('all'); const view = ref<'cards' | 'table'>('cards')
const vehicles = computed<any[]>(() => data.value?.vehicles || [])
const fines = computed<any[]>(() => data.value?.fines || [])
const unpaid = computed(() => fines.value.filter(f => f.status !== 'paid'))
const finesMap = computed(() => { const m = new Map<string, any[]>(); for (const f of unpaid.value) { const k = f.plate_code + '|' + f.plate_no; (m.get(k) || m.set(k, []).get(k)!).push(f) } return m })
const finesOf = (v: any) => finesMap.value.get(v.plate_code + '|' + v.plate_no) || []
const fineTotal = (v: any) => finesOf(v).reduce((a, f) => a + Number(f.amount || 0), 0)
const kpi = computed(() => ({
  total: vehicles.value.length,
  cars: vehicles.value.filter(v => vehicleType(v) === 'car').length,
  trailers: vehicles.value.filter(v => vehicleType(v) === 'boat_trailer').length,
  expired: vehicles.value.filter(v => expiryState(v.mulkiya_expiry) === 'expired').length,
  soon: vehicles.value.filter(v => expiryState(v.mulkiya_expiry) === 'soon').length,
  fines: unpaid.value.length,
  finesTotal: unpaid.value.reduce((a, f) => a + Number(f.amount || 0), 0),
  wallet: data.value?.wallet_balance,
}))
const makes = computed(() => [...new Set(vehicles.value.map(v => v.make).filter(Boolean))].sort())
const shown = computed(() => vehicles.value.filter(v => {
  if (!vehicleMatches(v, q.value)) return false
  if (filter.value === 'expired') return expiryState(v.mulkiya_expiry) === 'expired'
  if (filter.value === 'soon') return expiryState(v.mulkiya_expiry) === 'soon'
  if (filter.value === 'type:car') return vehicleType(v) === 'car'
  if (filter.value === 'type:boat_trailer') return vehicleType(v) === 'boat_trailer'
  if (filter.value === 'fines') return finesOf(v).length > 0
  if (filter.value.startsWith('make:')) return v.make === filter.value.slice(5)
  return true
}))
const limit = ref(60); watch([q, filter], () => limit.value = 60)
const paged = computed(() => shown.value.slice(0, limit.value))
const money = (n: any) => Number(n || 0).toLocaleString('en-US', { maximumFractionDigits: 2 })
const fmtD = (d: any) => d ? String(d).slice(0, 10).split('-').reverse().join('/') : '—'
const chip = (d: any) => ({ expired: 't-bad', soon: 't-warn', ok: 't-ok', unknown: 't-gray' } as any)[expiryState(d)]
const daysLabel = (d: any) => { const n = daysTo(d); return n === null ? '' : n < 0 ? ` (${-n} ${t('garage.daysAgo')})` : ` (${n} ${t('garage.days')})` }
// Vehicle detail: full data copy + mulkiya copy + user name + fuel option
const sel = ref<any>(null); const editUser = ref(''); const editFuel = ref<string>(''); const msg = ref('')
function closeDetail() { sel.value = null }
function onKey(e: KeyboardEvent) { if (e.key === 'Escape') closeDetail() }
onMounted(() => window.addEventListener('keydown', onKey))
onBeforeUnmount(() => window.removeEventListener('keydown', onKey))
function open(v: any) { sel.value = v; editUser.value = v.user_name || ''; editFuel.value = v.has_fuel === null || v.has_fuel === undefined ? '' : String(v.has_fuel); msg.value = '' }
async function saveVehicle() {
  try {
    await $fetch('/api/garage/vehicle', { method: 'PUT', body: { id: sel.value.id, user_name: editUser.value, has_fuel: editFuel.value === '' ? null : Number(editFuel.value) } })
    await refresh(); sel.value = vehicles.value.find(v => v.id === sel.value.id) || sel.value; msg.value = t('garage.saved')
  } catch { msg.value = t('form.error') }
}
async function uploadMulkiya(e: Event, side = 'front') {
  const f = (e.target as HTMLInputElement).files?.[0]; if (!f) return
  const fd = new FormData(); fd.append('id', String(sel.value.id)); fd.append('file', f); fd.append('side', side)
  try { await $fetch('/api/garage/mulkiya', { method: 'POST', body: fd }); await refresh(); sel.value = vehicles.value.find(v => v.id === sel.value.id) || sel.value; msg.value = t('garage.saved') }
  catch { msg.value = t('form.error') }
}
</script>
<template>
  <div>
    <div class="top"><div><h1><UIcon name="i-material-symbols-garage-rounded" class="ic" />{{ t('nav.garage') }}</h1>
      <div class="sub">{{ t('garage.lastSync') }}: {{ data?.last_sync_at ? fmtD(data.last_sync_at) + ' ' + String(data.last_sync_at).slice(11, 16) : t('garage.never') }}
        <span v-if="syncDue(data?.last_sync_at)" class="tag t-warn">{{ t('garage.syncDue') }}</span>
        <span class="tag t-gray" data-testid="garage-wallet">{{ t('garage.wallet') }}: <b dir="ltr">{{ kpi.wallet === null || kpi.wallet === undefined ? '—' : money(kpi.wallet) + ' AED' }}</b></span></div></div></div>
    <div class="kpis">
      <div class="card kpi kpi-total" data-testid="garage-total" style="cursor:pointer" @click="filter='all';q=''"><span>{{ t('garage.total') }}</span><b>{{ kpi.total }}</b></div>
      <div class="card kpi" style="cursor:pointer" @click="filter='type:car'"><span>{{ t('garage.cars') }}</span><b>{{ kpi.cars }}</b></div>
      <div class="card kpi" style="cursor:pointer" @click="filter='type:boat_trailer'"><span>{{ t('garage.trailers') }}</span><b>{{ kpi.trailers }}</b></div>
      <div class="card kpi bad" style="cursor:pointer" @click="filter='expired'"><span>{{ t('garage.expired') }}</span><b>{{ kpi.expired }}</b></div>
      <div class="card kpi warn" style="cursor:pointer" @click="filter='soon'"><span>{{ t('garage.soon') }}</span><b>{{ kpi.soon }}</b></div>
      <div class="card kpi bad" style="cursor:pointer" @click="filter='fines'"><span>{{ t('garage.fines') }} ({{ kpi.fines }})</span><b dir="ltr">{{ money(kpi.finesTotal) }} AED</b></div>
    </div>
    <div style="display:flex;gap:8px;align-items:center;margin:14px 0;flex-wrap:wrap">
      <input v-model="q" class="search wide" data-testid="garage-search" :placeholder="t('garage.search')">
      <select v-model="filter" data-testid="garage-filter">
        <option value="all">{{ t('garage.all') }}</option>
        <option value="type:car">{{ t('garage.cars') }}</option>
        <option value="type:boat_trailer">{{ t('garage.trailers') }}</option>
        <option value="expired">{{ t('garage.expired') }}</option>
        <option value="soon">{{ t('garage.soon') }}</option>
        <option value="fines">{{ t('garage.withFines') }}</option>
        <option v-for="m in makes" :key="m" :value="'make:' + m">{{ m }}</option>
      </select>
      <button class="btn o s" data-testid="garage-view" @click="view = view === 'cards' ? 'table' : 'cards'">{{ view === 'cards' ? t('garage.table') : t('garage.cards') }}</button>
      <a class="btn o s" data-testid="garage-excel" href="/api/garage/export" style="text-decoration:none"><UIcon name="i-lucide-file-spreadsheet" class="ic" />{{ t('garage.excel') }}</a>
      <button v-if="q || filter !== 'all'" class="btn o s" data-testid="garage-clear" @click="q = ''; filter = 'all'">{{ locale === 'ar' ? 'مسح البحث والفلاتر' : 'Clear search & filters' }}</button>
      <span class="sub">{{ shown.length }} / {{ kpi.total }}</span>
    </div>
    <div v-if="view === 'cards'" class="ggrid">
      <article v-for="v in paged" :key="v.id" class="card gcard" data-testid="garage-card" @click="open(v)">
        <div class="plate" dir="ltr"><span class="plate-code">{{ v.plate_code }}</span><span class="plate-no">{{ v.plate_no }}</span><span class="plate-em">{{ v.emirate }}</span></div>
        <div class="gtitle">{{ v.make }} {{ v.model }} <span v-if="vehicleType(v) === 'boat_trailer'" class="tag t-warn">{{ t('garage.trailer') }}</span> <span class="sub">{{ v.year || '' }}</span></div>
        <div class="sub">{{ v.color }}<span v-if="v.user_name"> · {{ v.user_name }}</span>
          <span v-if="v.has_fuel === 1" class="tag t-ok">{{ t('garage.fuelYes') }}</span>
          <span v-else-if="v.has_fuel === 0" class="tag t-gray">{{ t('garage.fuelNo') }}</span></div>
        <div class="grow"><span>{{ t('garage.mulkiya') }}</span><span class="tag" :class="chip(v.mulkiya_expiry)" dir="ltr">{{ fmtD(v.mulkiya_expiry) }}</span></div>
        <div class="grow"><span>{{ t('garage.insurance') }}</span><span class="tag" :class="chip(v.insurance_expiry)" dir="ltr">{{ fmtD(v.insurance_expiry) }}</span></div>
        <div v-if="finesOf(v).length" class="grow"><span>{{ t('garage.fines') }}</span><span class="tag t-bad" dir="ltr">{{ finesOf(v).length }} · {{ money(fineTotal(v)) }} AED</span></div>
      </article>
      <div v-if="!shown.length" class="card" style="padding:18px">{{ t('garage.none') }}</div>
    </div>
    <div v-else class="card"><div class="tw"><table class="emp">
      <tr><th>{{ t('garage.plate') }}</th><th>{{ t('garage.vehicle') }}</th><th>{{ t('garage.user') }}</th><th>{{ t('garage.mulkiya') }}</th><th>{{ t('garage.insurance') }}</th><th>{{ t('garage.fines') }}</th></tr>
      <tr v-for="v in paged" :key="v.id" class="c" data-testid="garage-row" @click="open(v)">
        <td dir="ltr"><b>{{ v.plate_code }} {{ v.plate_no }}</b></td><td>{{ v.make }} {{ v.model }} {{ v.year || '' }}</td><td>{{ v.user_name || '—' }}</td>
        <td><span class="tag" :class="chip(v.mulkiya_expiry)" dir="ltr">{{ fmtD(v.mulkiya_expiry) }}</span></td>
        <td><span class="tag" :class="chip(v.insurance_expiry)" dir="ltr">{{ fmtD(v.insurance_expiry) }}</span></td>
        <td dir="ltr">{{ finesOf(v).length ? money(fineTotal(v)) + ' AED' : '—' }}</td></tr>
    </table></div></div>
    <button v-if="shown.length > limit" class="btn o" style="margin:14px auto;display:block" @click="limit += 60">{{ locale === 'ar' ? 'عرض المزيد' : 'Show more' }} ({{ shown.length - limit }})</button>
    <Teleport to="body"><div v-if="sel" class="mask" data-testid="garage-detail" style="position:fixed;inset:0;z-index:9999;display:flex;align-items:center;justify-content:center;background:rgba(20,24,32,.55);padding:12px" @click.self="closeDetail">
      <div class="modal" style="width:min(760px,94vw);max-height:90vh;overflow:auto">
        <div class="row" style="justify-content:space-between;align-items:center">
          <div class="plate" dir="ltr"><span class="plate-code">{{ sel.plate_code }}</span><span class="plate-no">{{ sel.plate_no }}</span><span class="plate-em">{{ sel.emirate }} {{ sel.category }}</span></div>
          <button class="btn o s" data-testid="garage-close" @click="closeDetail">✕</button></div>
        <h2 style="margin:12px 0 4px">{{ sel.make }} {{ sel.model }} {{ sel.year || '' }}</h2>
        <div class="gdetail">
          <div><span>{{ t('garage.color') }}</span><b>{{ sel.color || '—' }}</b></div>
          <div><span>{{ t('garage.chassis') }}</span><b dir="ltr">{{ sel.chassis || '—' }}</b></div>
          <div><span>{{ t('garage.engine') }}</span><b dir="ltr">{{ sel.engine || '—' }}</b></div>
          <div><span>{{ t('garage.status') }}</span><b>{{ sel.status }}</b></div>
          <div><span>{{ t('garage.type') }}</span><b>{{ vehicleType(sel) === 'boat_trailer' ? t('garage.trailer') : t('garage.car') }}</b></div>
          <div><span>{{ t('garage.mulkiya') }}</span><b><span class="tag" :class="chip(sel.mulkiya_expiry)" dir="ltr">{{ fmtD(sel.mulkiya_expiry) }}</span>{{ daysLabel(sel.mulkiya_expiry) }}</b></div>
          <div><span>{{ t('garage.insurance') }}</span><b><span class="tag" :class="chip(sel.insurance_expiry)" dir="ltr">{{ fmtD(sel.insurance_expiry) }}</span>{{ daysLabel(sel.insurance_expiry) }}</b></div>
          <div><span>{{ t('garage.insurer') }}</span><b>{{ sel.insurer || '—' }}</b></div>
          <div><span>{{ t('garage.policy') }}</span><b dir="ltr">{{ sel.policy_no || '—' }}</b></div>
        </div>
        <template v-if="finesOf(sel).length">
          <h3>{{ t('garage.fines') }} — <span dir="ltr">{{ money(fineTotal(sel)) }} AED</span></h3>
          <div v-for="f in finesOf(sel)" :key="f.id" class="grow"><span>{{ f.kind === 'darb' ? t('garage.darbFine') : t('garage.mawaqifFine') }} · <span dir="ltr">{{ fmtD(f.fine_date) }}</span></span><b dir="ltr">{{ money(f.amount) }} AED</b></div>
        </template>
        <h3>{{ t('garage.mulkiyaCopy') }} — {{ t('garage.front') }}</h3>
        <img loading="lazy" decoding="async" v-if="sel.mulkiya_mime && sel.mulkiya_mime !== 'application/pdf'" :src="`/api/garage/mulkiya?id=${sel.id}&v=${encodeURIComponent(sel.mulkiya_name||'')}`" data-testid="garage-mulkiya-img" style="max-width:100%;border-radius:8px" alt="">
        <iframe v-else-if="sel.mulkiya_mime" :src="`/api/garage/mulkiya?id=${sel.id}&v=${encodeURIComponent(sel.mulkiya_name||'')}`" data-testid="garage-mulkiya-pdf" style="width:100%;height:420px;border:0;border-radius:8px;background:#fff" />
        <div v-else class="sub">{{ t('garage.noMulkiya') }}</div>
        <h3>{{ t('garage.mulkiyaCopy') }} — {{ t('garage.back') }}</h3>
        <img loading="lazy" decoding="async" v-if="sel.mulkiya_back_mime && sel.mulkiya_back_mime !== 'application/pdf'" :src="`/api/garage/mulkiya?id=${sel.id}&side=back&v=${encodeURIComponent(sel.mulkiya_back_name||'')}`" data-testid="garage-mulkiya-back-img" style="max-width:100%;border-radius:8px" alt="">
        <iframe v-else-if="sel.mulkiya_back_mime" :src="`/api/garage/mulkiya?id=${sel.id}&side=back&v=${encodeURIComponent(sel.mulkiya_back_name||'')}`" data-testid="garage-mulkiya-back-pdf" style="width:100%;height:420px;border:0;border-radius:8px;background:#fff" />
        <div v-else class="sub">{{ t('garage.noMulkiya') }}</div>
        <template v-if="me?.role === 'office'">
          <label>{{ t('garage.uploadMulkiya') }} — {{ t('garage.front') }}</label>
          <input type="file" accept="application/pdf,image/*" data-testid="garage-mulkiya-file" @change="uploadMulkiya($event, 'front')">
          <label>{{ t('garage.uploadMulkiya') }} — {{ t('garage.back') }}</label>
          <input type="file" accept="application/pdf,image/*" data-testid="garage-mulkiya-back-file" @change="uploadMulkiya($event, 'back')">
          <label>{{ t('garage.user') }}</label>
          <input v-model="editUser" data-testid="garage-user">
          <label>{{ t('garage.fuel') }}</label>
          <select v-model="editFuel" data-testid="garage-fuel">
            <option value="">—</option><option value="1">{{ t('garage.fuelYes') }}</option><option value="0">{{ t('garage.fuelNo') }}</option>
          </select>
          <div class="row" style="margin-top:10px"><button class="btn s" data-testid="garage-save" @click="saveVehicle">{{ t('form.save') }}</button></div>
          <div v-if="msg" class="sub" data-testid="garage-msg">{{ msg }}</div>
        </template>
      </div>
    </div></Teleport>
  </div>
</template>
<style scoped>
.kpis{display:grid;grid-template-columns:repeat(auto-fit,minmax(160px,1fr));gap:12px}
.ggrid{display:grid;grid-template-columns:repeat(auto-fill,minmax(260px,1fr));gap:14px}
.gcard{content-visibility:auto;contain-intrinsic-size:auto 180px;padding:16px;cursor:pointer;transition:transform .15s,box-shadow .15s}
.gcard:hover{transform:translateY(-3px);box-shadow:0 10px 24px rgba(23,32,46,.14)}
.plate{display:inline-flex;align-items:stretch;gap:0;background:#fff;border:2px solid #17202e;border-radius:8px;overflow:hidden;font-weight:800;color:#17202e}
.plate-code{background:#17202e;color:#fff;padding:4px 10px;font-size:20px}
.plate-no{padding:4px 12px;font-size:22px;letter-spacing:1px}
.plate-em{align-self:center;padding:0 10px;font-size:11px;letter-spacing:1px;color:#666}
.gtitle{font-size:17px;font-weight:800;margin:10px 0 2px}
.grow{display:flex;justify-content:space-between;align-items:center;gap:8px;padding:6px 0;border-top:1px dashed rgba(23,32,46,.12)}
.gdetail{display:grid;grid-template-columns:repeat(auto-fit,minmax(200px,1fr));gap:10px 18px;margin:12px 0}
.gdetail span{display:block;font-size:12px;opacity:.65}
</style>
