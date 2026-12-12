<script setup lang="ts">
// Insurance register: every insured member per employee file, with card view (his Dec 9 decision: its own sidebar section).
const { t, locale } = useI18n(); const localePath = useLocalePath()
const q = ref('')
const { data, refresh } = await useFetch<any[]>('/api/reports/insurance', { query: { q }, headers: useRequestHeaders(['cookie']) })
let tm: any
const search = () => { clearTimeout(tm); tm = setTimeout(() => refresh(), 250) }
const nm = (r: any) => (locale.value === 'ar' && r.name_ar ? r.name_ar : r.name_en)
const { data: me } = useNuxtData('me')
// User-editable table columns (show/hide, reorder, resize; persisted per user)
const colDefs = computed(() => [
  { key: 'serial', label: t('emp.serial') },
  { key: 'file', label: t('emp.file') }, { key: 'emp', label: t('emp.emp') },
  { key: 'card', label: t('rep.insCard') }, { key: 'members', label: t('rep.insMembers') }])
const tp = useTablePrefs('insurance', colDefs.value)
const colLabel = (k: string) => colDefs.value.find(c => c.key === k)?.label || k
// Plain table print (his Dec 9: exactly the visible columns, no letterhead)
const printTable = useTablePrint()
const cellText = (k: string, r: any): string => {
  if (k === 'file') return r.file_no
  if (k === 'emp') return nm(r)
  if (k === 'card') return r.card_at ? '✓' : t('rep.noCard')
  return String((r.members || []).length)
}
function printIns() { printTable({ title: t('nav.insurance'), headers: tp.visibleCols.value.map(colLabel), rows: (data.value || []).map((r: any, ri: number) => tp.visibleCols.value.map(k => k === 'serial' ? String(ri + 1) : cellText(k, r))), dir: locale.value === 'ar' ? 'rtl' : 'ltr' }) }
let rz: { key: string; x: number; w: number } | null = null
function rzStart(e: MouseEvent, k: string) { const th = (e.target as HTMLElement).closest('th'); if (!th) return; rz = { key: k, x: e.clientX, w: th.getBoundingClientRect().width }; e.preventDefault(); e.stopPropagation() }
onMounted(() => {
  tp.load()
  window.addEventListener('mousemove', (e) => { if (rz) tp.setWidth(rz.key, Math.min(1200, Math.max(50, rz.w + (e.clientX - rz.x) * (document.documentElement.dir === 'rtl' ? -1 : 1)))) })
  window.addEventListener('mouseup', () => { rz = null })
})
const editFor = ref(''); const editId = ref(0); const insMsg = ref('')
// In-page card preview (his Dec 10 decision: full-size lightbox inside the page, never a new tab; PDFs render in the modal too).
const pv = ref(''); const pvPdf = ref(false)
const cardUrl = (r: any) => `/api/employees/${encodeURIComponent(r.file_no)}/documents/insurance`
function previewCard(r: any) { pv.value = cardUrl(r); pvPdf.value = r.card_mime === 'application/pdf' }
const mf = reactive<Record<string, any>>({ name: '', relation: '', category: '', band: '', gender: '', dob: null, nationality: '', passport: '', eid: '', job: '', notes: '' })
const mfReset = () => Object.assign(mf, { name: '', relation: '', category: '', band: '', gender: '', dob: null, nationality: '', passport: '', eid: '', job: '', notes: '' })
function startEdit(m: any) { editFor.value = m.file_no; editId.value = m.id; Object.assign(mf, { name: m.name, relation: m.relation, category: m.category, band: m.band, gender: m.gender || '', dob: m.dob ? String(m.dob).slice(0, 10) : null, nationality: m.nationality, passport: m.passport, eid: m.eid, job: m.job, notes: m.notes }); insMsg.value = '' }
async function saveMember() {
  insMsg.value = ''
  try {
    await $fetch(`/api/employees/${editFor.value}/insurance/${editId.value}`, { method: 'PUT', body: { ...mf } })
    editFor.value = ''; await refresh()
  } catch { insMsg.value = t('form.error') }
}
async function delMember(m: any) {
  if (!confirm(t('rep.insDelC'))) return
  await $fetch(`/api/employees/${m.file_no}/insurance/${m.id}`, { method: 'DELETE' }); await refresh()
}
</script>
<template>
  <div class="phone-other-scope">
    <div class="top"><div><h1><UIcon name="i-lucide-heart-pulse" class="ic" />{{ t('nav.insurance') }}</h1></div></div>
        <div class="phone-tools" style="display:flex;gap:8px;align-items:center;margin-bottom:12px"><TableCols :cols="colDefs" :tp="tp" /><button class="btn o" data-testid="tbl-print" @click="printIns"><UIcon name="i-lucide-printer" class="ic" />{{ t('tbl.print') }}</button><input v-model="q" class="search" data-testid="ins-search" :placeholder="t('emp.search')" style="margin-bottom:0" @input="search"></div>
    <section class="phone-only phone-cards">
      <article v-for="r in data" :key="r.file_no" class="phone-card" data-testid="phone-ins-row">
        <NuxtLink :to="localePath('/employees/' + r.file_no)" class="phone-card-title">{{ nm(r) }} <bdi>{{ r.file_no }}</bdi></NuxtLink>
        <dl v-if="r.card_at" class="phone-card-facts">
          <div><dt>{{ locale === 'ar' ? 'شركة التأمين' : 'Insurer' }}</dt><dd>{{ locale === 'ar' ? 'غير مسجلة' : 'Not recorded' }}</dd></div>
          <div><dt>{{ locale === 'ar' ? 'تاريخ انتهاء التأمين' : 'Policy expiry' }}</dt><dd>{{ locale === 'ar' ? 'غير مسجل' : 'Not recorded' }}</dd></div>
        </dl>
        <div v-if="r.card_at" class="phone-card-actions">
          <button type="button" class="btn o" data-testid="phone-ins-view" @click="previewCard(r)"><UIcon name="i-lucide-file-text" class="ic" />{{ t('rep.viewDoc') }}</button>
          <a class="btn o" :href="cardUrl(r)" download data-testid="phone-ins-download"><UIcon name="i-lucide-download" class="ic" />{{ locale === 'ar' ? 'تنزيل البطاقة' : 'Download card' }}</a>
        </div>
        <div v-else>{{ t('rep.noCard') }}</div>
        <details v-if="r.members.length" :open="editFor === r.file_no || undefined">
          <summary>{{ t('rep.insMembers') }} ({{ r.members.length }})</summary>
          <div v-for="m in r.members" :key="m.id" class="phone-member">
            <b v-if="m.name !== nm(r)">{{ m.name }}</b><div>{{ m.relation }}</div><bdi>{{ [m.category, m.band].filter(Boolean).join(' · ') }}</bdi>
            <div v-if="me?.role === 'office'" class="phone-card-actions"><button type="button" class="btn o" @click="startEdit(m)">{{ t('form.editbtn') }}</button><button type="button" class="btn d" @click="delMember(m)">{{ t('rep.insDel') }}</button></div>
          </div>
          <div v-if="editFor === r.file_no" class="phone-ins-form"><InsuranceMemberForm :model-value="mf" :ins-msg="insMsg" @save="saveMember" @cancel="editFor = ''" /></div>
        </details>
      </article>
      <div v-if="!data?.length" class="phone-card">{{ t('emp.none') }}</div>
    </section>
    <div class="card desktop-only"><div class="tw"><table class="emp" :class="{ upref: tp.hasCustom.value }"><tbody>
      <tr><th v-for="k in tp.visibleCols.value" :key="k" :style="tp.widthOf(k) ? { width: tp.widthOf(k) + 'px' } : {}">{{ colLabel(k) }}<span class="colrz" @mousedown="rzStart($event, k)" @click.stop /></th></tr>
      <template v-for="(r, ri) in data" :key="r.file_no">
      <tr class="c" data-testid="ins-row" @click="navigateTo(localePath('/employees/' + r.file_no))">
        <td v-for="k in tp.visibleCols.value" :key="k" :data-label="colLabel(k)" :dir="k === 'file' || k === 'serial' ? 'ltr' : undefined"><template v-if="k === 'serial'"><span data-testid="ins-serial">{{ ri + 1 }}</span></template>
        <template v-else-if="k === 'file'">{{ r.file_no }}<span v-if="/^T/i.test(r.file_no || '')" class="tag bad" data-testid="test-badge" style="margin-inline-start:6px">TEST</span></template>
        <template v-else-if="k === 'emp'">{{ nm(r) }}</template>
        <template v-else-if="k === 'card'"><button v-if="r.card_at" class="btn o s" style="padding:3px" data-testid="ins-card-view" @click.stop="previewCard(r)"><img v-if="r.card_mime !== 'application/pdf'" :src="`/api/employees/${r.file_no}/documents/insurance`" data-testid="ins-card" style="max-width:120px;max-height:80px;border-radius:6px;display:block;cursor:zoom-in" alt=""><span v-else data-testid="ins-pdf" style="display:inline-flex;align-items:center;gap:4px;padding:6px 10px;font-size:12px"><UIcon name="i-lucide-file-text" />PDF</span></button><span v-else class="sub" data-testid="ins-none">{{ t('rep.noCard') }}</span></template>
        <template v-else></template></td></tr>
      <tr v-for="m in r.members" :key="'m' + m.id" data-testid="ins-member">
        <td v-for="k in tp.visibleCols.value" :key="k" :data-label="colLabel(k)" :dir="k === 'card' ? 'ltr' : undefined" :class="{ sub: k === 'card' }"><template v-if="k === 'file' || k === 'serial'"></template><template v-else-if="k === 'emp'">{{ m.name }} <span class="sub">{{ m.relation }}</span></template><template v-else-if="k === 'card'">{{ [m.category, m.band].filter(Boolean).join(' · ') || '—' }}</template>
        <template v-else><template v-if="me?.role === 'office'"><button class="btn o s" data-testid="ins-edit" @click="startEdit(m)">{{ t('form.editbtn') }}</button> <button class="btn o s" data-testid="ins-del" @click="delMember(m)">{{ t('rep.insDel') }}</button></template></template></td></tr>
      <tr v-if="editFor === r.file_no" data-testid="ins-form"><td :colspan="Math.max(1, tp.visibleCols.value.length)">
        <InsuranceMemberForm :model-value="mf" :ins-msg="insMsg" @save="saveMember" @cancel="editFor = ''" />
      </td></tr>
      </template>
      <tr v-if="!data?.length"><td colspan="4">{{ t('emp.none') }}</td></tr>
    </tbody></table></div></div>
    <div v-if="pv" class="mask" data-testid="ins-pv-mask" @click.self="pv = ''">
      <div class="modal" style="width:auto;max-width:94vw;max-height:94vh;padding:12px">
        <div class="row" style="justify-content:space-between;align-items:center;margin-bottom:8px"><b>{{ t('rep.insCard') }}</b><button class="btn o s" data-testid="ins-pv-close" @click="pv = ''">✕</button></div>
        <img v-if="!pvPdf" :src="pv" data-testid="ins-pv-img" style="max-width:88vw;max-height:80vh;min-width:min(560px,84vw);border-radius:8px;display:block" alt="">
        <iframe v-else :src="pv" data-testid="ins-pv-pdf" style="width:82vw;height:80vh;border:0;border-radius:8px;background:#fff" />
      </div>
    </div>
  </div>
</template>
