<script setup lang="ts">
const route = useRoute(); const { t, locale } = useI18n(); const localePath = useLocalePath()
const { data, error, refresh } = await useFetch<any>(`/api/employees/${route.params.fileNo}`, { headers: useRequestHeaders(['cookie']) })
async function restore() { await $fetch(`/api/employees/${route.params.fileNo}/restore`, { method: 'POST' }); await refresh() }
const edit = ref(false)
const { data: me } = useNuxtData('me')
async function saved() { edit.value = false; await refreshNuxtData() }
async function toggleRenewal() { await $fetch(`/api/employees/${route.params.fileNo}/renewal`, { method: 'PUT', body: { under_renewal: !(data.value as any)?.under_renewal } }); await refresh() }
const DOC_KINDS = ['photo', 'passport', 'eid_front', 'eid_back', 'residence', 'insurance', 'contract', 'offer', 'licence', 'other']
const docMsg = ref('')
const docMap = computed<Record<string, string>>(() => { const m: Record<string, string> = {}; for (const d of (data.value?.documents || [])) m[d.kind] = String(d.created_at); return m })
async function upload(e: any, kind: string) {
  const f = e.target.files?.[0]; docMsg.value = ''
  if (!f) return
  if (f.size > 2_000_000) { docMsg.value = 'invalid_image'; return }
  const r = new FileReader()
  r.onload = async () => {
    try { await $fetch(`/api/employees/${route.params.fileNo}/documents/${kind}`, { method: 'POST', body: { data: String(r.result) } }); await refresh() }
    catch { docMsg.value = 'invalid_image' }
  }
  r.readAsDataURL(f)
}
const keys = ['job_title', 'job_title_ar', 'work_place_ar', 'work_place_en', 'nationality', 'gender', 'passport_no', 'total_salary', 'residence_file_no', 'passport_expiry', 'emirates_id_expiry', 'visa_expiry', 'date_of_birth', 'join_date', 'basic_salary', 'status']
const bankEdit = ref(false); const bankMsg = ref('')
const bankForm = reactive<Record<string, string>>({ iban: '', swift: '', payroll_card: '' })
function startBank() { const b = (data.value as any)?.bank || {}; bankForm.iban = b.iban || ''; bankForm.swift = b.swift || ''; bankForm.payroll_card = b.payroll_card || ''; bankMsg.value = ''; bankEdit.value = true }
async function saveBank() {
  bankMsg.value = ''
  try { await $fetch(`/api/employees/${route.params.fileNo}/bank`, { method: 'PUT', body: { ...bankForm } }); bankEdit.value = false; await refresh() }
  catch { bankMsg.value = t('form.error') }
}
const dates = ['passport_expiry', 'emirates_id_expiry', 'visa_expiry', 'date_of_birth', 'join_date']
const val = (k: string) => { const v = (data.value as any)?.[k]; if (v === null || v === undefined || v === '') return '—'; if (dates.includes(k)) { const s = String(v).slice(0, 10); return s.slice(8, 10) + '/' + s.slice(5, 7) + '/' + s.slice(0, 4) } if (k === 'status') return t('emp.' + v); if (k === 'gender') return t(v === 'f' ? 'emp.female' : 'emp.male'); if (k.endsWith('salary')) return Number(v).toLocaleString('en-US', { minimumFractionDigits: 2 }); return v }
</script>
<template>
  <div v-if="data"><div class="top"><div><h1 data-testid="emp-name">{{ data.file_no }} · {{ locale === 'ar' && data.name_ar ? data.name_ar : data.name_en }}</h1></div><div class="row"><button v-if="data.status === 'ended'" class="btn" data-testid="restore" @click="restore">{{ locale === 'ar' ? 'استرجاع للقوائم' : 'Restore to lists' }}</button><button v-if="me?.role === 'office'" class="btn" data-testid="edit-emp" @click="edit = true"><UIcon name="i-lucide-pencil" class="ic" />{{ t('form.editbtn') }}</button><button v-if="me?.role === 'office'" class="btn o" data-testid="renewal-toggle" @click="toggleRenewal">{{ data.under_renewal ? t('emp.renewalOff') : t('emp.renewalOn') }}</button></div></div>
    <div class="card"><div v-for="k in keys" :key="k" class="dr"><div class="l">{{ t('f.' + k) }}</div><div class="ltr">{{ val(k) }}</div></div>
      <div class="dr" data-testid="renewal-row"><div class="l">{{ t('emp.renewalStatus') }}</div><div class="ltr"><span v-if="data.under_renewal" class="tag" style="background:#B8860B;color:#fff" data-testid="renewal-badge">{{ t('emp.underRenewal') }}</span><span v-else>{{ t('emp.nofile') }}</span></div></div></div>
    <div class="card" data-testid="bank-card"><b>{{ t('emp.bankTitle') }}</b>
      <div class="dr" style="margin-top:8px"><div class="l">{{ t('bank.iban') }}</div><div class="ltr" data-testid="bank-iban" :style="!data.bank?.iban && !data.bank?.payroll_card ? 'color:#B3392F' : ''">{{ data.bank?.iban || t('emp.nofile') }}</div></div>
      <div class="dr"><div class="l">{{ t('bank.swift') }}</div><div class="ltr" data-testid="bank-swift">{{ data.bank?.swift || t('emp.nofile') }}</div></div>
      <div class="dr"><div class="l">{{ t('bank.payroll_card') }}</div><div class="ltr" data-testid="bank-cardno" :style="!data.bank?.iban && !data.bank?.payroll_card ? 'color:#B3392F' : ''">{{ data.bank?.payroll_card || t('emp.nofile') }}</div></div>
      <div v-if="data.bank?.source_month" class="dr"><div class="l">{{ t('bank.source_month') }}</div><div class="ltr" data-testid="bank-src">{{ data.bank.source_month }}</div></div>
      <div v-if="!data.bank?.iban && !data.bank?.payroll_card" class="err" data-testid="bank-missing" style="margin-top:6px">{{ t('emp.bankMissing') }}</div>
      <button v-if="me?.role === 'office' && !bankEdit" class="btn o s" data-testid="bank-edit" style="margin-top:8px" @click="startBank"><UIcon name="i-lucide-pencil" class="ic" />{{ t('form.editbtn') }}</button>
      <div v-if="bankEdit" style="margin-top:8px">
        <label>{{ t('bank.iban') }}</label><input v-model="bankForm.iban" data-testid="bank-f-iban" dir="ltr">
        <label>{{ t('bank.swift') }}</label><input v-model="bankForm.swift" data-testid="bank-f-swift" dir="ltr">
        <label>{{ t('bank.payroll_card') }}</label><input v-model="bankForm.payroll_card" data-testid="bank-f-card" dir="ltr">
        <div class="row" style="margin-top:8px"><button class="btn s" data-testid="bank-save" @click="saveBank">{{ t('form.save') }}</button><button class="btn o s" data-testid="bank-cancel" @click="bankEdit = false">{{ t('form.cancel') }}</button></div>
        <div v-if="bankMsg" class="err" data-testid="bank-err">{{ bankMsg }}</div>
      </div>
    </div>
    <div class="card" data-testid="doc-card"><b>{{ t('emp.docsTitle') }}</b>
      <div class="row" style="flex-wrap:wrap;gap:14px;margin-top:10px;align-items:flex-start">
        <div v-for="k in DOC_KINDS" :key="k" style="width:180px" :data-testid="'doc-' + k">
          <div class="sub" style="font-weight:700">{{ t('doc.' + k) }}</div>
          <a v-if="docMap[k]" :href="`/api/employees/${route.params.fileNo}/documents/${k}?t=${docMap[k]}`" target="_blank" :data-testid="'doc-open-' + k"><img :src="`/api/employees/${route.params.fileNo}/documents/${k}?t=${docMap[k]}`" data-testid="doc-img" style="width:180px;max-height:120px;object-fit:cover;border-radius:8px;border:1px solid var(--border);cursor:zoom-in" alt=""></a>
          <div v-else class="sub" data-testid="doc-none" style="border:1px dashed var(--border);border-radius:8px;height:60px;display:flex;align-items:center;justify-content:center">{{ t('emp.noCard') }}</div>
          <label v-if="me?.role === 'office' || me?.role === 'manager'" class="btn o s" style="margin-top:6px" :data-testid="'doc-upload-' + k">{{ docMap[k] ? t('emp.replaceCard') : t('emp.uploadCard') }}<input type="file" accept="image/jpeg,image/png" style="display:none" @change="(e) => upload(e, k)" /></label>
        </div>
      </div>
      <div v-if="docMsg" class="err" data-testid="doc-err">{{ docMsg }}</div></div>
    <EmployeeForm v-if="edit" :initial="data" @saved="saved" @close="edit = false" />
  </div>
  <div v-else data-testid="not-found"><div class="top"><div><h1>{{ t('emp.notFound') }}</h1><div class="sub">{{ error?.statusCode === 404 ? route.params.fileNo : '' }}</div></div></div>
    <NuxtLink :to="localePath('/employees')" class="btn o" data-testid="back"><UIcon name="i-lucide-arrow-left" class="ic" />{{ t('emp.back') }}</NuxtLink></div>
</template>
