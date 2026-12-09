<script setup lang="ts">
// Insurance register: every insured member per employee file, with card view (his Dec 9 decision: its own sidebar section).
const { t, locale } = useI18n(); const localePath = useLocalePath()
const q = ref('')
const { data, refresh } = await useFetch<any[]>('/api/reports/insurance', { query: { q }, headers: useRequestHeaders(['cookie']) })
let tm: any
const search = () => { clearTimeout(tm); tm = setTimeout(() => refresh(), 250) }
const nm = (r: any) => (locale.value === 'ar' && r.name_ar ? r.name_ar : r.name_en)
const { data: me } = useNuxtData('me')
const editFor = ref(''); const editId = ref(0); const insMsg = ref('')
const mf = reactive<Record<string, any>>({ name: '', relation: '', category: '', band: '', gender: '', dob: null, nationality: '', passport: '', eid: '', job: '', notes: '' })
const mfReset = () => Object.assign(mf, { name: '', relation: '', category: '', band: '', gender: '', dob: null, nationality: '', passport: '', eid: '', job: '', notes: '' })
function startAdd(f: string) { editFor.value = f; editId.value = 0; mfReset(); insMsg.value = '' }
function startEdit(m: any) { editFor.value = m.file_no; editId.value = m.id; Object.assign(mf, { name: m.name, relation: m.relation, category: m.category, band: m.band, gender: m.gender || '', dob: m.dob ? String(m.dob).slice(0, 10) : null, nationality: m.nationality, passport: m.passport, eid: m.eid, job: m.job, notes: m.notes }); insMsg.value = '' }
async function saveMember() {
  insMsg.value = ''
  try {
    if (editId.value) await $fetch(`/api/employees/${editFor.value}/insurance/${editId.value}`, { method: 'PUT', body: { ...mf } })
    else await $fetch(`/api/employees/${editFor.value}/insurance`, { method: 'POST', body: { ...mf } })
    editFor.value = ''; await refresh()
  } catch { insMsg.value = t('form.error') }
}
async function delMember(m: any) {
  if (!confirm(t('rep.insDelC'))) return
  await $fetch(`/api/employees/${m.file_no}/insurance/${m.id}`, { method: 'DELETE' }); await refresh()
}
</script>
<template>
  <div>
    <div class="top"><div><h1><UIcon name="i-lucide-heart-pulse" class="ic" />{{ t('nav.insurance') }}</h1></div></div>
        <input v-model="q" class="search" data-testid="ins-search" :placeholder="t('emp.search')" style="margin-bottom:12px" @input="search">
    <div class="card"><div class="tw"><table>
      <tr><th>{{ t('emp.file') }}</th><th>{{ t('emp.emp') }}</th><th>{{ t('rep.insCard') }}</th><th>{{ t('rep.insMembers') }}</th></tr>
      <template v-for="r in data" :key="r.file_no">
      <tr class="c" data-testid="ins-row" @click="navigateTo(localePath('/employees/' + r.file_no))">
        <td dir="ltr">{{ r.file_no }}<span v-if="/^T/i.test(r.file_no || '')" class="tag bad" data-testid="test-badge" style="margin-inline-start:6px">TEST</span></td>
        <td>{{ nm(r) }}</td>
        <td><a v-if="r.card_at" :href="`/api/employees/${r.file_no}/documents/insurance`" target="_blank"><img v-if="r.card_mime !== 'application/pdf'" :src="`/api/employees/${r.file_no}/documents/insurance`" data-testid="ins-card" style="max-width:120px;max-height:80px;border-radius:6px;border:1px solid var(--border);cursor:zoom-in" alt=""><span v-else data-testid="ins-pdf" style="display:inline-flex;align-items:center;gap:4px;border:1px solid var(--border);border-radius:6px;padding:6px 10px;color:var(--muted);font-size:12px"><UIcon name="i-lucide-file-text" />PDF</span></a><span v-else class="sub" data-testid="ins-none">{{ t('rep.noCard') }}</span></td>
        <td><button v-if="me?.role === 'office'" class="btn o s" data-testid="ins-add" @click.stop="startAdd(r.file_no)">{{ t('rep.insAdd') }}</button></td></tr>
      <tr v-for="m in r.members" :key="'m' + m.id" data-testid="ins-member">
        <td></td><td>{{ m.name }} <span class="sub">{{ m.relation }}</span></td><td dir="ltr" class="sub">{{ [m.category, m.band].filter(Boolean).join(' · ') || '—' }}</td>
        <td><template v-if="me?.role === 'office'"><button class="btn o s" data-testid="ins-edit" @click="startEdit(m)">{{ t('form.editbtn') }}</button> <button class="btn o s" data-testid="ins-del" @click="delMember(m)">{{ t('rep.insDel') }}</button></template></td></tr>
      <tr v-if="editFor === r.file_no" data-testid="ins-form"><td colspan="4">
        <label>{{ t('insm.name') }}</label><input v-model="mf.name" data-testid="ins-f-name">
        <label>{{ t('insm.relation') }}</label><input v-model="mf.relation" data-testid="ins-f-relation" dir="rtl">
        <label>{{ t('insm.category') }}</label><input v-model="mf.category" data-testid="ins-f-category" dir="ltr">
        <label>{{ t('insm.band') }}</label><input v-model="mf.band" data-testid="ins-f-band" dir="ltr">
        <label>{{ t('f.gender') }}</label><select v-model="mf.gender" data-testid="ins-f-gender"><option value="">—</option><option value="m">{{ t('emp.male') }}</option><option value="f">{{ t('emp.female') }}</option></select>
        <label>{{ t('f.date_of_birth') }}</label><DatePick v-model="mf.dob" testid="ins-f-dob" />
        <label>{{ t('f.nationality') }}</label><input v-model="mf.nationality" data-testid="ins-f-nationality">
        <label>{{ t('f.passport_no') }}</label><input v-model="mf.passport" data-testid="ins-f-passport" dir="ltr">
        <label>{{ t('insm.eid') }}</label><input v-model="mf.eid" data-testid="ins-f-eid" dir="ltr">
        <label>{{ t('f.job_title') }}</label><input v-model="mf.job" data-testid="ins-f-job">
        <label>{{ t('insm.notes') }}</label><input v-model="mf.notes" data-testid="ins-f-notes">
        <div class="row" style="margin-top:8px"><button class="btn s" data-testid="ins-save" @click="saveMember">{{ t('form.save') }}</button><button class="btn o s" data-testid="ins-cancel" @click="editFor = ''">{{ t('form.cancel') }}</button></div>
        <div v-if="insMsg" class="err" data-testid="ins-err">{{ insMsg }}</div>
      </td></tr>
      </template>
      <tr v-if="!data?.length"><td colspan="4">{{ t('emp.none') }}</td></tr>
    </table></div></div>
  </div>
</template>
