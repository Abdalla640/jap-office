<script setup lang="ts">
const { locale } = useI18n(); const ar = computed(() => locale.value === 'ar')
const empQ = ref(''); const emp = ref(''); const hits = ref<any[]>([]); const picked = ref<any>(null); let tm: any; let skip = false
watch(empQ, v => { if (skip) { skip = false; return } clearTimeout(tm); picked.value = null; emp.value = ''; tm = setTimeout(async () => { hits.value = v.length ? await $fetch<any[]>('/api/employees/pick', { query: { q: v } }) : [] }, 250) })
function pick(h: any) { skip = true; picked.value = h; emp.value = h.file_no; empQ.value = `${h.file_no} - ${ar.value && h.name_ar ? h.name_ar : h.name_en}`; hits.value = [] }
const end = ref(''); const unpaid = ref(0); const basic = ref<number | null>(null)
const r = ref<any>(null); const err = ref('')
// Item 13 (approved): automatic (default, current behavior) or manual via Calculate button. Same authenticated fetch and formula in both modes.
const mode = ref<'auto' | 'manual'>('auto')
const pending = ref(false)
const endValid = ref(true)
let seq = 0  // response guard: only the newest request for the current inputs/mode may write r/err
async function calc() {
  if (pending.value) return  // re-entry guard: one in-flight calculation at a time
  const my = ++seq
  err.value = ''
  pending.value = true
  try {
    const res = await $fetch('/api/eos', { query: { file_no: emp.value, end: end.value, unpaid: unpaid.value || 0, basic: basic.value ?? undefined } })
    if (my === seq) r.value = res
  } catch (e: any) {
    if (my === seq) { r.value = null; err.value = e?.data?.statusMessage || 'error' }
  } finally {
    if (my === seq) pending.value = false
  }
}
watch([emp, end, endValid, unpaid, basic, mode], async () => {
  seq++  // invalidate any in-flight response for older inputs or the previous mode
  r.value = null; err.value = ''; pending.value = false
  if (!emp.value || !end.value || !endValid.value) return  // no calculation while the displayed date is not a valid committed value
  if (mode.value !== 'auto') return
  await calc()
})
const fm = (n: number) => n.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })
const creating = ref(false)
async function createLetter() { creating.value = true; try { const res = await $fetch<any>('/api/letters', { method: 'POST', body: { type: 'eos', employee: emp.value, extra: { end: end.value, unpaid: String(unpaid.value || 0), basic: basic.value ? String(basic.value) : undefined } } }); await navigateTo(localePath('/letters/' + res.id)) } finally { creating.value = false } }
const localePath = useLocalePath()
</script>
<template>
  <div class="phone-eos"><div class="top"><div><h1><UIcon name="i-lucide-calculator" class="ic" />{{ ar ? 'نهاية الخدمة' : 'End of service' }}</h1><div class="sub">{{ ar ? 'حسب ملف حساب نهاية الخدمة المعتمد. بدل الإجازات على الراتب الأساسي، بحد أقصى 60 يومًا.' : 'By the approved end-of-service calculator. Leave encashment on basic, capped at 60 days.' }}</div></div></div>
    <div class="card">
      <div class="row" style="margin-bottom:12px;gap:6px" data-testid="eos-mode">
        <button class="btn" :class="{on: mode==='auto'}" data-testid="eos-mode-auto" @click="mode='auto'">{{ ar ? 'تلقائي' : 'Automatic' }}</button>
        <button class="btn" :class="{on: mode==='manual'}" data-testid="eos-mode-manual" @click="mode='manual'">{{ ar ? 'يدوي' : 'Manual' }}</button>
      </div>
      <label>{{ ar ? 'الموظف' : 'Employee' }}</label>
      <input v-model="empQ" data-testid="f-emp" autocomplete="off"><div v-if="hits.length" class="hits"><button v-for="h in hits" :key="h.file_no" data-testid="emp-opt" @click="pick(h)">{{ h.file_no }} - {{ ar && h.name_ar ? h.name_ar : h.name_en }}</button></div>
      <label>{{ ar ? 'تاريخ نهاية الخدمة' : 'End of service date' }}</label>
      <DatePick v-model="end" v-model:valid="endValid" report-validity testid="f-end" />
      <label>{{ ar ? 'أيام الإجازة بدون راتب' : 'Unpaid leave days' }}</label>
      <input v-model.number="unpaid" type="number" min="0" data-testid="f-unpaid" dir="ltr">
      <label>{{ ar ? 'الراتب الأساسي' : 'Basic salary' }}</label>
      <input v-model.number="basic" type="number" min="0" data-testid="f-basic" dir="ltr" :placeholder="picked?.basic_salary ? String(picked.basic_salary) : ''">
      <div v-if="err" class="err" data-testid="eos-err">{{ err }}</div>
      <div v-if="mode==='manual'" class="row" style="margin-top:10px"><button class="btn" data-testid="eos-calc" :disabled="!emp || !end || !endValid || pending" @click="calc">{{ ar ? (pending ? 'جارٍ الحساب…' : 'احسب') : (pending ? 'Calculating…' : 'Calculate') }}</button></div>
      <div v-if="mode==='manual' && !r && !err" class="hint" data-testid="eos-manual-hint">{{ ar ? 'تظهر النتيجة بعد الضغط على «احسب» فقط' : 'The result appears only after pressing Calculate' }}</div>
      <div class="row" style="margin-top:14px"><button v-if="r && r.final" class="btn" data-testid="eos-letter" :disabled="creating" @click="createLetter">{{ ar ? 'إنشاء خطاب التسوية' : 'Create settlement letter' }}</button></div>
    </div>
    <div v-if="r" class="card" data-testid="eos-result"><div class="tw"><table><tbody>
      <tr><td>{{ ar ? 'تاريخ التعيين' : 'Hire date' }}</td><td dir="ltr" data-testid="eos-hire">{{ r.employee.join_date.split('-').reverse().join('/') }}</td></tr>
      <tr><td>{{ ar ? 'نهاية الخدمة بعد خصم بدون راتب' : 'End date after unpaid days' }}</td><td dir="ltr">{{ r.terminationAfterUnpaid.split('-').reverse().join('/') }}</td></tr>
      <tr><td>{{ ar ? 'المدة بالأشهر' : 'Service months' }}</td><td data-testid="eos-months">{{ r.months }}</td></tr>
      <tr v-if="!r.final"><td colspan="2" data-testid="eos-zero"><b>{{ ar ? 'أقل من سنة خدمة: لا مكافأة نهاية خدمة' : 'Under one year of service: no end-of-service gratuity' }}</b></td></tr>
      <template v-else>
        <tr><td>{{ ar ? 'أول 5 سنوات (21 يومًا عن كل سنة)' : 'First 5 years (21 days per year)' }}</td><td data-testid="eos-v1">{{ fm(r.value1) }}</td></tr>
        <tr><td>{{ ar ? 'ما بعد 5 سنوات (شهر عن كل سنة)' : 'After 5 years (one month per year)' }}</td><td data-testid="eos-v2">{{ fm(r.value2) }}</td></tr>
        <tr><td><b>{{ ar ? 'مكافأة نهاية الخدمة' : 'End-of-service gratuity' }}</b></td><td><b data-testid="eos-final">{{ fm(r.final) }}</b></td></tr>
        <tr><td>{{ ar ? `بدل إجازات (${r.leave.days} يوم × ${fm(r.leave.daily)})` : `Leave encashment (${r.leave.days} days x ${fm(r.leave.daily)})` }}</td><td data-testid="eos-leave">{{ fm(r.leave.amount) }}</td></tr>
        <tr><td><b>{{ ar ? 'الإجمالي' : 'Total' }}</b></td><td><b data-testid="eos-grand">{{ fm(r.grand) }}</b></td></tr>
      </template>
    </tbody></table></div></div>
  </div>
</template>

<style scoped>
.btn.on{background:#2f4bd7;border-color:#2f4bd7;color:#fff}
.hint{color:#8a94a2;font-size:12.5px;border:1px dashed #c4ccd8;border-radius:8px;padding:10px;margin-top:10px;text-align:center}
</style>
