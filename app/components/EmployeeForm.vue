<script setup lang="ts">
const props = defineProps<{ initial?: Record<string, any> | null }>()
const emit = defineEmits<{ saved: [string], close: [] }>()
const { t } = useI18n()
const editing = !!props.initial
const f = reactive<Record<string, any>>({ file_no: '', name_en: '', name_ar: '', nationality: '', gender: '', job_title: '', job_title_ar: '', work_place_ar: 'قصر جبل علي', work_place_en: 'Jebel Ali Palace', passport_no: '', residence_file_no: '', emirates_id_no: '', passport_expiry: null, emirates_id_expiry: null, visa_expiry: null, date_of_birth: null, join_date: null, basic_salary: '', total_salary: '', status: 'active', ...(props.initial || {}) })
const errs = ref<Record<string, string[]>>({}); const msg = ref(''); const busy = ref(false)
const salEff = ref(''); const salReason = ref(''); const salAppr = ref('')
const salChanged = computed(() => !!props.initial && (String(props.initial.basic_salary ?? '') !== String(f.basic_salary ?? '') || String(props.initial.total_salary ?? '') !== String(f.total_salary ?? '')))
const today = new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Dubai' })
async function save() {
  if (document.querySelector('[data-dp-err]')) { msg.value = t('date.fixfirst'); return }
  busy.value = true; errs.value = {}; msg.value = ''
  try {
    const body = { ...f, basic_salary: f.basic_salary === '' ? null : f.basic_salary, total_salary: f.total_salary === '' ? null : f.total_salary }
    if (editing && salChanged.value) { if (!salEff.value || !salReason.value.trim()) { msg.value = t('form.salaryMeta'); busy.value = false; return } body.salary_effective = salEff.value; body.salary_reason = salReason.value.trim(); if (salAppr.value.trim()) body.salary_approved_by = salAppr.value.trim() }
    if (editing) await ($fetch as any)(`/api/employees/${f.file_no}`, { method: 'PUT', body })
    else await ($fetch as any)('/api/employees', { method: 'POST', body })
    emit('saved', f.file_no)
  } catch (e: any) {
    if (e?.statusCode === 422) errs.value = e.data?.data || {}
    else if (e?.statusCode === 409) msg.value = e?.data?.statusMessage === 'salary_closed_month' ? t('form.salaryClosed') : t('form.exists')
    else msg.value = t('form.error')
  } finally { busy.value = false }
}
const txt = ['file_no', 'name_en', 'name_ar', 'nationality', 'job_title', 'job_title_ar', 'work_place_ar', 'work_place_en', 'passport_no', 'residence_file_no', 'basic_salary', 'total_salary']
const dates: [string, string?, string?][] = [['passport_expiry'], ['emirates_id_expiry'], ['visa_expiry'], ['date_of_birth', '1900-01-01', today], ['join_date', '1950-01-01', today]]
</script>
<template>
  <div class="mask" data-testid="emp-form"><div class="modal" style="width:620px;max-width:94vw">
    <h3>{{ editing ? t('form.edit') : t('form.new') }}</h3>
    <template v-for="k in txt" :key="k">
      <label>{{ t('f.' + k) }}</label>
      <input v-model="f[k]" :class="{ fierr: !!errs[k] }" :disabled="editing && k === 'file_no'" :data-testid="'f-' + k" :type="k.endsWith('salary') ? 'number' : 'text'" :step="k.endsWith('salary') ? '0.01' : undefined" min="0" :dir="['name_ar','work_place_ar'].includes(k) ? 'rtl' : 'ltr'">
      <div v-if="errs[k]" class="fmsg" :data-testid="'e-' + k">{{ t('form.invalid') }}</div>
    </template>
    <label>{{ t('f.gender') }}</label>
    <select v-model="f.gender" data-testid="f-gender"><option value="">—</option><option value="m">{{ t('emp.male') }}</option><option value="f">{{ t('emp.female') }}</option></select>
    <label>{{ t('f.status') }}</label>
    <select v-model="f.status" data-testid="f-status"><option value="active">{{ t('emp.active') }}</option><option value="leave">{{ t('emp.leave') }}</option><option value="ended">{{ t('emp.ended') }}</option></select>
    <template v-for="d in dates" :key="d[0]">
      <label>{{ t('f.' + d[0]) }}</label>
      <DatePick v-model="f[d[0]!]" :min="d[1]" :max="d[2]" :testid="'f-' + d[0]" />
    </template>
    <template v-if="editing && salChanged">
      <label>{{ t('f.salary_effective') }}</label>
      <DatePick v-model="salEff" testid="f-salary_effective" />
      <label>{{ t('f.salary_reason') }}</label>
      <input v-model="salReason" data-testid="f-salary_reason" maxlength="300">
      <label>{{ t('f.salary_approved_by') }}</label>
      <input v-model="salAppr" data-testid="f-salary_approved_by" maxlength="100">
    </template>
    <div v-else-if="editing" class="sub" style="grid-column:1/-1" data-testid="f-salary-hint">{{ t('form.salaryHint') }}</div>
    <div v-if="msg" style="color:#B3392F;margin-top:8px" data-testid="form-msg">{{ msg }}</div>
    <div class="row" style="margin-top:14px"><button class="btn" :disabled="busy" data-testid="save" @click="save"><UIcon name="i-lucide-check" class="ic" />{{ t('form.save') }}</button><button class="btn o" @click="emit('close')"><UIcon name="i-lucide-x" class="ic" />{{ t('form.cancel') }}</button></div>
  </div></div>
</template>
