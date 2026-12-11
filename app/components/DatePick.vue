<script setup lang="ts">
// One date picker for every field. English digits, DD/MM/YYYY, calendar list, min/max rules.
const props = defineProps<{ modelValue?: string | null, min?: string, max?: string, testid?: string, placeholder?: string, valid?: boolean, reportValidity?: boolean }>()
const emit = defineEmits<{ 'update:modelValue': [string | null], 'update:valid': [boolean] }>()
const { locale } = useI18n()
const open = ref(false); const text = ref(''); const err = ref('')
const pad = (n: number) => String(n).padStart(2, '0')
const toText = (iso?: string | null) => (iso ? `${iso.slice(8, 10)}/${iso.slice(5, 7)}/${iso.slice(0, 4)}` : '')
const now = new Date()
const view = reactive({ y: now.getFullYear(), m: now.getMonth() })
function sync(v?: string | null) { if (v) { view.y = +v.slice(0, 4); view.m = +v.slice(5, 7) - 1 } }
watch(() => props.modelValue, v => { text.value = toText(v); sync(v) }, { immediate: true })
// Opt-in validity signal (item 13, EOS only, requires report-validity): false whenever the displayed text differs from the committed model
// (partial or invalid typing), true when they match (including both empty). Parents that do not listen are unaffected.
watch([text, () => props.modelValue], () => { if (props.reportValidity) emit('update:valid', text.value === toText(props.modelValue)) }, { immediate: true })
const years = computed(() => { const a = props.min ? +props.min.slice(0, 4) : 1950, b = props.max ? +props.max.slice(0, 4) : now.getFullYear() + 15; return Array.from({ length: b - a + 1 }, (_, i) => b - i) })
const iso = (y: number, m: number, d: number) => `${y}-${pad(m + 1)}-${pad(d)}`
const bad = (v: string) => (props.min && v < props.min ? 'min' : props.max && v > props.max ? 'max' : '')
const months = computed(() => Array.from({ length: 12 }, (_, i) => new Intl.DateTimeFormat(locale.value === 'ar' ? 'ar-u-nu-latn' : 'en-GB', { month: 'long' }).format(new Date(2026, i, 1))))
const first = computed(() => new Date(view.y, view.m, 1).getDay())
const days = computed(() => new Date(view.y, view.m + 1, 0).getDate())
function pick(d: number) {
  const v = iso(view.y, view.m, d); if (bad(v)) return
  err.value = ''; emit('update:modelValue', v)
  // Opt-in (item 13, EOS): also resync the displayed text locally. When the picked date equals the
  // committed model (e.g. recovering from invalid/partial typing), no prop change fires, so without
  // this the box would keep showing the invalid text after the calendar closes.
  if (props.reportValidity) text.value = toText(v)
  open.value = false
}
function mask() {
  const digits = text.value.replace(/\D/g, '').slice(0, 8)
  let out = digits
  if (digits.length > 4) out = `${digits.slice(0, 2)}/${digits.slice(2, 4)}/${digits.slice(4)}`
  else if (digits.length > 2) out = `${digits.slice(0, 2)}/${digits.slice(2)}`
  text.value = out
  if (digits.length === 8) typed()
}
function typed() {
  const m = /^(\d{2})\/(\d{2})\/(\d{4})$/.exec(text.value.trim())
  if (!text.value.trim()) { emit('update:modelValue', null); err.value = ''; return }
  if (!m) { err.value = 'format'; return }
  const d = new Date(+m[3]!, +m[2]! - 1, +m[1]!)
  if (d.getFullYear() !== +m[3]! || d.getMonth() !== +m[2]! - 1 || d.getDate() !== +m[1]!) { err.value = 'format'; return }
  const v = iso(+m[3]!, +m[2]! - 1, +m[1]!); const b = bad(v)
  if (b) { err.value = b; return }
  err.value = ''; emit('update:modelValue', v)
}
function shift(n: number) { let m = view.m + n, y = view.y; if (m < 0) { m = 11; y-- } if (m > 11) { m = 0; y++ } view.m = m; view.y = y }
const wk = computed(() => (locale.value === 'ar' ? ['ح', 'ن', 'ث', 'ر', 'خ', 'ج', 'س'] : ['Su', 'Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa']))
</script>
<template>
  <div style="position:relative">
    <div style="display:flex;gap:6px">
      <input v-model="text" dir="ltr" inputmode="numeric" :placeholder="placeholder || $t('date.ph')" :data-testid="testid" autocomplete="off" maxlength="10" @input="mask" @change="typed">
      <button type="button" class="btn o s" :data-testid="(testid || 'dp') + '-btn'" @click="open = !open"><UIcon name="i-lucide-calendar" class="ic" /></button>
      <button v-if="text" type="button" class="btn o s" :data-testid="(testid || 'dp') + '-clear'" @click="text = ''; err = ''; emit('update:modelValue', null)"><UIcon name="i-lucide-x" class="ic" /></button>
    </div>
    <div v-if="err" data-dp-err style="color:#B3392F;font-size:12px" :data-testid="(testid || 'dp') + '-err'">{{ $t('date.' + err) }}</div>
    <div v-if="open" class="card" style="position:absolute;z-index:30;margin-top:4px;width:260px;padding:10px;inset-inline-end:0" dir="ltr" :data-testid="(testid || 'dp') + '-cal'">
      <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:6px">
        <button type="button" class="btn o s" @click="shift(-1)">‹</button>
        <span><select v-model.number="view.m" style="width:auto;padding:3px" :data-testid="(testid || 'dp') + '-month'"><option v-for="(mn, i) in months" :key="i" :value="i">{{ mn }}</option></select> <select v-model.number="view.y" style="width:auto;padding:3px" :data-testid="(testid || 'dp') + '-year'"><option v-for="y in years" :key="y" :value="y">{{ y }}</option></select></span>
        <button type="button" class="btn o s" @click="shift(1)">›</button>
      </div>
      <div style="display:grid;grid-template-columns:repeat(7,1fr);gap:2px;text-align:center;font-size:12px">
        <span v-for="w in wk" :key="w" style="color:#7A7566">{{ w }}</span>
        <span v-for="i in first" :key="'e' + i" />
        <button v-for="d in days" :key="d" type="button" :disabled="!!bad(iso(view.y, view.m, d))" :data-day="d"
          :style="{ padding: '6px 0', border: 0, borderRadius: '6px', cursor: bad(iso(view.y, view.m, d)) ? 'not-allowed' : 'pointer', background: modelValue === iso(view.y, view.m, d) ? '#AE9001' : 'transparent', color: modelValue === iso(view.y, view.m, d) ? '#fff' : bad(iso(view.y, view.m, d)) ? '#ccc' : '#1F2430' }"
          @click="pick(d)">{{ d }}</button>
      </div>
      <div style="text-align:end;margin-top:6px"><button type="button" class="btn o s" @click="open = false">{{ $t('date.close') }}</button></div>
    </div>
  </div>
</template>
