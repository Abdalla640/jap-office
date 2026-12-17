<script setup lang="ts">
import { COUNTRIES_AR } from '../../../shared/countries'
import { BANK_OPTIONS } from '../../../shared/banks'
import { LETTER_TYPES, ADDRESSEES, typeLabel, isSalary, isReq, isAddr, isFreeSalary } from '../../../shared/letters'
import { isFree } from '../../../shared/letters'
import { FORM_FIELDS, isForm, type FormType } from '../../../shared/forms'
import { isPaper, plus6, VISA_KINDS } from '../../../shared/papers'
import { natAr } from '../../../shared/letters'
const props = defineProps<{ kind?: string }>()
const req = props.kind === 'requests'; const base = req ? '/requests' : '/letters'
const ENTRY = ['entry_semi', 'entry_daily']
const typesList = LETTER_TYPES.filter(x => (ENTRY.includes(x.value) ? String(useRoute().query.type || '') === x.value : isReq(x.value) === req) && x.value !== 'eos')
const { t, locale } = useI18n(); const localePath = useLocalePath()
const { data: me } = useNuxtData('me')
const type = ref(ENTRY.includes(String(useRoute().query.type || '')) ? String(useRoute().query.type) : ''); const emp = ref(''); const empQ = ref(''); const addressee = ref(''); const other = ref(''); const newPp = ref('')
// Preselect the employee when opened from an employee file (user, Dec 9 2026: requests from inside the file).
const route = useRoute()
onMounted(async () => { const e = String(route.query.emp || ''); if (!e) return; try { const hs = await $fetch<any[]>('/api/employees/pick', { query: { q: e, type: type.value } }); const h = (hs || []).find((x: any) => x.file_no === e); if (h) pick(h) } catch {} })
const gender = ref('')
const tplId = ref(''); const tpls = ref<any[]>([])
watch(type, async (v) => { tplId.value = ''; tpls.value = (v === 'manual_en' || v === 'manual_ar') ? await $fetch<any[]>('/api/templates', { query: { type: v } }) : [] })
// Convenience (letters only, never forms): the addressee used last time is suggested, and the office can change it.
const { data: saved } = await useFetch<any[]>('/api/addressees', { headers: useRequestHeaders(['cookie']) })
const LAST = 'jap.lastAddressee'
watch(type, (v) => { if (!req && isAddr(v) && !addressee.value) { try { const a = JSON.parse(localStorage.getItem(LAST) || 'null'); if (a?.k) { addressee.value = a.k; other.value = a.o || '' } } catch {} } })
const free = reactive<Record<string, string>>({ name: '', name_ar: '', nationality: '', passport: '', job: '', job_ar: '', join_date: '', salary: '' })
const extra = reactive<Record<string, string>>({ rtype: '2', duration: '2' })
const today = () => new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Dubai' })
const P = reactive<any>({
  semi: { dt: today(), s: today(), e: plus6(today()), c: '', cen: '', w: '', car: '' },
  daily: { dt: today(), co: '', names: [{ n: '', id: '' }], veh: '', ed: '', et: '', aim: '', to: '', pn: '', ph: '', xd: '', xt: '' },
  visa: { kind: 'emb', country: '', g: 'M', pay: 'him', txt: '', rows: [{ n: '', nat: '', pp: '' }] },
  covid: { rows: [{ n: '', g: 'MALE', d: '', id: '', c: '' }] }
})
const pkey = computed(() => ({ entry_semi: 'semi', entry_daily: 'daily', visa: 'visa', covid: 'covid' } as any)[type.value] || '')
const prow = computed<any[]>(() => P[pkey.value].rows); const dnames = computed<any[]>(() => P.daily.names)
const hasLatin = (v: string) => /[A-Za-z]/.test(String(v || ''))
const rowHits = ref<Record<string, any[]>>({}); let rtm: any
function rowSearch(k: string, i: number, v: string) { clearTimeout(rtm); rtm = setTimeout(async () => { rowHits.value[k + i] = v.length ? await $fetch<any[]>('/api/employees/pick', { query: { q: v } }) : [] }, 250) }
function rowPick(i: number, h: any) {
  const r = P[pkey.value].rows[i]; rowHits.value[pkey.value + i] = []; r.q = ''
  if (type.value === 'covid') Object.assign(r, { n: h.name_en || '', g: h.gender === 'f' ? 'FEMALE' : 'MALE', d: h.dob || '', id: h.emirates_id_no || '', c: h.nationality || '' })
  else { const na = natAr(h.nationality || ''); Object.assign(r, { n: h.name_ar && !hasLatin(h.name_ar) ? h.name_ar : '', nat: hasLatin(na) ? '' : na, pp: h.passport_no || '' }) }
}
const addRow = () => { const k = pkey.value; P[k].rows.push(type.value === 'covid' ? { n: '', g: 'MALE', d: '', id: '', c: '' } : { n: '', nat: '', pp: '' }) }
const delRow = (i: number) => { const a = P[pkey.value].rows; a.splice(i, 1); if (!a.length) addRow() }
watch(() => P.semi.s, v => { P.semi.e = plus6(v) })
async function goPaper() {
  err.value = ''; const k = pkey.value, x = P[k]; busy.value = true
  try {
    if ((k === 'semi' && !x.c.trim() && !x.cen.trim()) || (k === 'daily' && !x.co.trim()) || ((k === 'visa' || k === 'covid') && !x.rows.some((r: any) => String(r.n).trim()))) { err.value = t('letters.need'); return }
    if (k === 'visa' && (hasLatin(x.country) || x.rows.some((r: any) => hasLatin(r.n) || hasLatin(r.nat)))) { err.value = locale.value === 'ar' ? 'الاسم والجنسية والدولة تُكتب بالعربي فقط. رقم الجواز وحده بالإنجليزي.' : 'Name, nationality and country must be in Arabic only. Only the passport number stays in English.'; return }
    const paper = JSON.parse(JSON.stringify(x)); if (paper.rows) paper.rows.forEach((r: any) => delete r.q)
    const r = await $fetch<any>('/api/letters', { method: 'POST', body: { type: type.value, paper } })
    await navigateTo(localePath(base + '/' + r.id))
  } catch { err.value = t('form.error') } finally { busy.value = false }
}
const lv = ref<any>(null); const exc = ref('')
watch(() => [type.value, emp.value, extra.ltype, extra.start, extra.end], async () => {
  lv.value = null
  if (type.value !== 'leave' || !emp.value || !extra.start || !extra.end || String(extra.end) < String(extra.start)) return
  try { lv.value = await $fetch('/api/leave/check', { query: { file_no: emp.value, ltype: extra.ltype || 'annual', start: extra.start, end: extra.end } }) } catch { lv.value = null }
})
const lvBad = computed(() => type.value === 'leave' && !!extra.start && !!extra.end && String(extra.end) < String(extra.start))
// Travel destination: airports of the picked employee's nationality country (searchable by IATA code or name).
const aps = ref<any[]>([])
watch(() => [type.value, emp.value], async () => {
  aps.value = []
  if (type.value !== 'leave' || !emp.value) return
  try { const r = await $fetch<any>('/api/airports', { query: { file_no: emp.value } }); aps.value = r.airports || [] } catch { aps.value = [] }
})
const ffields = computed(() => {
  const fs = isForm(type.value) ? FORM_FIELDS[type.value as FormType] : []
  if (type.value === 'leave' && extra.ltype === 'emergency') return fs.filter(f => f.key !== 'tk' && f.key !== 'dest')
  return fs
})
const hits = ref<any[]>([]); const picked = ref<any>(null); const err = ref(''); const busy = ref(false)
const errBox = ref<HTMLElement | null>(null)
watch(err, v => { if (v) nextTick(() => errBox.value?.scrollIntoView({ block: 'center', behavior: 'smooth' })) })
let tm: any
let skip = false
watch(empQ, v => { if (skip) { skip = false; return } clearTimeout(tm); picked.value = null; emp.value = ''; tm = setTimeout(async () => { hits.value = v.length ? await $fetch<any[]>('/api/employees/pick', { query: { q: v, type: type.value } }) : [] }, 250) })
function pick(h: any) { skip = true; picked.value = h; gender.value = h.gender === 'f' || h.gender === 'm' ? h.gender : ''; emp.value = h.file_no; empQ.value = `${h.file_no} - ${locale.value === 'ar' && h.name_ar ? h.name_ar : h.name_en}`; hits.value = [] }
const expired = computed(() => !!picked.value && isAddr(type.value) && picked.value.passport_expiry && String(picked.value.passport_expiry).slice(0, 10) < new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Dubai' }))
const step = computed(() => {
  if (!type.value) return 1
  if (isPaper(type.value)) {
    const x: any = P[pkey.value]
    const ok = (pkey.value === 'semi' && (x.c.trim() || x.cen.trim())) || (pkey.value === 'daily' && x.co.trim()) || ((pkey.value === 'visa' || pkey.value === 'covid') && x.rows.some((r: any) => String(r.n).trim()))
    return ok ? 3 : 2
  }
  if (isFree(type.value)) return free.name && (!isFreeSalary(type.value) || free.salary) ? 3 : 2
  if (type.value === 'leave' || type.value === 'eos' || isAddr(type.value) || isForm(type.value)) return emp.value ? 3 : 2
  return 3
})
const pvRows = computed<[string, string][]>(() => {
  const rows: [string, string][] = []
  if (picked.value) rows.push([t('emp.emp'), empQ.value])
  if (isFree(type.value) && free.name) rows.push([locale.value === 'ar' ? 'الاسم' : 'Name', free.name])
  if (isAddr(type.value) && addressee.value) { const a = ADDRESSEES.find(x => x.key === addressee.value); rows.push([t('letters.addressee'), other.value && ['bank', 'embassy', 'other'].includes(addressee.value) ? other.value : (a ? (locale.value === 'ar' ? a.ar : a.en) : '')]) }
  if (isForm(type.value)) for (const f of ffields.value) if (extra[f.key]) rows.push([locale.value === 'ar' ? f.ar : f.en, String(extra[f.key])])
  if (isPaper(type.value)) { const x: any = P[pkey.value]; if (pkey.value === 'semi' && (x.c || x.cen)) rows.push([locale.value === 'ar' ? 'الشركة' : 'Company', x.c || x.cen]); if (pkey.value === 'daily' && x.co) rows.push([locale.value === 'ar' ? 'الشركة' : 'Company', x.co]); if (x.rows) { const ns = x.rows.filter((r: any) => String(r.n).trim()).map((r: any) => r.n); if (ns.length) rows.push([locale.value === 'ar' ? 'الأسماء' : 'Names', ns.join('، ')]) } }
  return rows
})
async function go() {
  if (isPaper(type.value)) return goPaper()
  err.value = ''
  if (req && (!type.value || (!emp.value && !isFree(type.value)))) { err.value = t('letters.need'); return }
  if (type.value && isFree(type.value) && (!free.name || (isFreeSalary(type.value) && !free.salary))) { err.value = t('letters.need'); return }
  if ((type.value === 'leave' || type.value === 'eos') && !emp.value) { err.value = t('letters.need'); return }
  if (!type.value) type.value = locale.value === 'ar' ? 'manual_ar' : 'manual_en'
  if ((isAddr(type.value) || type.value === 'exp') && !gender.value) { err.value = t('letters.needGender'); return }
  busy.value = true
  try {
    const r = await $fetch<any>('/api/letters', { method: 'POST', body: { type: type.value, template_id: tplId.value ? Number(tplId.value) : undefined, exception: type.value === 'leave' && exc.value ? exc.value : undefined, employee: emp.value || undefined, free: isFree(type.value) ? { name: free.name, name_ar: free.name_ar || undefined, nationality: free.nationality || undefined, passport: free.passport || undefined, job: free.job || undefined, job_ar: free.job_ar || undefined, join_date: free.join_date || undefined, salary: free.salary ? Number(free.salary) : undefined } : undefined, addressee: isAddr(type.value) ? addressee.value || undefined : undefined, addresseeOther: ['bank', 'embassy', 'other'].includes(addressee.value) ? other.value : undefined, passportNo: expired.value ? newPp.value : undefined, gender: isAddr(type.value) || type.value === 'exp' ? gender.value : undefined, extra: isForm(type.value) ? Object.fromEntries(ffields.value.map(f => [f.key, extra[f.key] || '']).filter(x => x[1])) : undefined } })
    if (!req && isAddr(type.value) && addressee.value) { try { localStorage.setItem(LAST, JSON.stringify({ k: addressee.value, o: other.value })) } catch {} }
    await navigateTo(localePath(base + '/' + r.id))
  } catch (e: any) { const m = e?.data?.statusMessage || e?.statusMessage; err.value = m === 'passport_expired' ? t('letters.ppExpired') : m === 'addressee_required' ? t('letters.addrReq') : m === 'exception_required' ? (locale.value === 'ar' ? 'اكتب سبب الاستثناء' : 'Write the exception reason') : m === 'dates_order' ? (locale.value === 'ar' ? 'تاريخ العودة قبل تاريخ السفر' : 'End date is before start date') : t('form.error') } finally { busy.value = false }
}
</script>
<template>
  <div>
    <div class="top"><div><h1><UIcon name="i-lucide-file-plus" class="ic" />{{ t('letters.new') }}</h1></div><NuxtLink :to="localePath(base)" class="btn o">{{ t('letters.back') }}</NuxtLink></div>
    <div v-if="me && me.role !== 'office'" class="card" data-testid="ro">{{ t('letters.officeOnly') }}</div>
    <div v-else class="nlwrap"><div class="card nl">
      <div class="steps" data-testid="steps"><div class="step" :class="{ on: step === 1, done: step > 1 }" data-testid="step1"><i>1</i>{{ t('letters.stepType') }}</div><div class="step" :class="{ on: step === 2, done: step > 2 }" data-testid="step2"><i>2</i>{{ t('letters.stepData') }}</div><div class="step" :class="{ on: step === 3, done: step > 3 }" data-testid="step3"><i>3</i>{{ t('letters.stepPreview') }}</div></div>
      <label>{{ t('letters.type') }}</label>
      <select v-model="type" data-testid="f-type"><option value="">—</option><option v-for="x in typesList" :key="x.value" :value="x.value">{{ typeLabel(x.value, locale) }}</option></select>
      <template v-if="isFree(type)">
        <label>{{ locale === 'ar' ? 'الاسم (إنجليزي) *' : 'Name (English) *' }}</label><input v-model="free.name" data-testid="fr-name" autocomplete="off">
        <label>{{ locale === 'ar' ? 'الاسم (عربي)' : 'Name (Arabic)' }}</label><input v-model="free.name_ar" dir="rtl" data-testid="fr-name-ar" autocomplete="off">
        <label>{{ locale === 'ar' ? 'الجنسية' : 'Nationality' }}</label><input v-model="free.nationality" data-testid="fr-nat" autocomplete="off">
        <label>{{ locale === 'ar' ? 'رقم الجواز' : 'Passport no.' }}</label><input v-model="free.passport" dir="ltr" data-testid="fr-pp" autocomplete="off">
        <label>{{ locale === 'ar' ? 'الوظيفة (إنجليزي)' : 'Position (English)' }}</label><input v-model="free.job" data-testid="fr-job" autocomplete="off">
        <label>{{ locale === 'ar' ? 'الوظيفة (عربي)' : 'Position (Arabic)' }}</label><input v-model="free.job_ar" dir="rtl" data-testid="fr-job-ar" autocomplete="off">
        <label>{{ locale === 'ar' ? 'تاريخ التعيين' : 'Hire date' }}</label><DatePick :model-value="free.join_date ?? null" testid="fr-join" @update:model-value="(v: string | null) => free.join_date = v || ``" />
        <template v-if="isFreeSalary(type)"><label>{{ locale === 'ar' ? 'الراتب الإجمالي *' : 'Gross salary *' }}</label><input v-model="free.salary" inputmode="decimal" data-testid="fr-salary" autocomplete="off"></template>
      </template>
      <template v-if="tpls.length"><label>{{ locale === 'ar' ? 'قالب محفوظ (اختياري)' : 'Saved template (optional)' }}</label><select v-model="tplId" data-testid="f-tpl"><option value="">—</option><option v-for="x in tpls" :key="x.id" :value="x.id">{{ x.name }}</option></select></template>
      <template v-if="isPaper(type)">
        <template v-if="type === 'entry_semi'">
          <label>{{ locale === 'ar' ? 'تاريخ الخطاب' : 'Letter date' }}</label><DatePick v-model="P.semi.dt" testid="p-dt" />
          <label>{{ locale === 'ar' ? 'بداية المدة' : 'Start date' }}</label><DatePick v-model="P.semi.s" testid="p-s" />
          <label>{{ locale === 'ar' ? 'نهاية المدة' : 'End date' }}</label><DatePick v-model="P.semi.e" testid="p-e" />
          <label>{{ locale === 'ar' ? 'اسم الشركة (عربي)' : 'Company name (Arabic)' }}</label><input v-model="P.semi.c" dir="rtl" data-testid="p-c" autocomplete="off">
          <label>{{ locale === 'ar' ? 'اسم الشركة (إنجليزي)' : 'Company name (English)' }}</label><input v-model="P.semi.cen" dir="ltr" data-testid="p-cen" autocomplete="off">
          <label>{{ locale === 'ar' ? 'عدد العمال' : 'Number of workers' }}</label><input v-model="P.semi.w" dir="ltr" data-testid="p-w" autocomplete="off">
          <label>{{ locale === 'ar' ? 'عدد السيارات' : 'Number of cars' }}</label><input v-model="P.semi.car" dir="ltr" data-testid="p-car" autocomplete="off">
        </template>
        <template v-else-if="type === 'entry_daily'">
          <label>{{ locale === 'ar' ? 'التاريخ (التوقيع)' : 'Date (signatures)' }}</label><DatePick v-model="P.daily.dt" testid="p-dt" />
          <label>{{ locale === 'ar' ? 'اسم الشركة' : 'Company name' }}</label><input v-model="P.daily.co" data-testid="p-co" autocomplete="off">
          <label>{{ locale === 'ar' ? 'الأسماء' : 'Names' }}</label>
          <div v-for="(n, i) in dnames" :key="i" class="row" style="gap:6px;margin-bottom:6px"><input v-model="n.n" :data-testid="'p-n' + i" :placeholder="locale === 'ar' ? 'الاسم' : 'Name'" autocomplete="off"><input v-model="n.id" dir="ltr" :data-testid="'p-id' + i" :placeholder="locale === 'ar' ? 'رقم الهوية' : 'ID no.'" autocomplete="off"><button v-if="P.daily.names.length > 1" type="button" class="btn o s" @click="P.daily.names.splice(i, 1)">×</button></div>
          <div><button type="button" class="btn o s" data-testid="p-addname" @click="P.daily.names.push({ n: '', id: '' })">+ {{ locale === 'ar' ? 'إضافة اسم' : 'Add name' }}</button></div>
          <label>{{ locale === 'ar' ? 'رقم السيارة' : 'Vehicle no.' }}</label><input v-model="P.daily.veh" dir="ltr" data-testid="p-veh" autocomplete="off">
          <label>{{ locale === 'ar' ? 'تاريخ الدخول' : 'Entry date' }}</label><DatePick v-model="P.daily.ed" testid="p-ed" />
          <label>{{ locale === 'ar' ? 'وقت الدخول' : 'Entry time' }}</label><input v-model="P.daily.et" dir="ltr" placeholder="08:00 AM" data-testid="p-et" autocomplete="off">
          <label>{{ locale === 'ar' ? 'الهدف من الدخول' : 'Aim of entry' }}</label><input v-model="P.daily.aim" data-testid="p-aim" autocomplete="off">
          <label>{{ locale === 'ar' ? 'الجهة المتجه إليها' : 'Heading to' }}</label><input v-model="P.daily.to" data-testid="p-to" autocomplete="off">
          <label>{{ locale === 'ar' ? 'اسم جهة الاتصال' : 'Contact name' }}</label><input v-model="P.daily.pn" data-testid="p-pn" autocomplete="off">
          <label>{{ locale === 'ar' ? 'رقم الهاتف' : 'Phone number' }}</label><input v-model="P.daily.ph" dir="ltr" data-testid="p-ph" autocomplete="off">
          <label>{{ locale === 'ar' ? 'تاريخ الخروج' : 'Exit date' }}</label><DatePick v-model="P.daily.xd" testid="p-xd" />
          <label>{{ locale === 'ar' ? 'وقت الخروج' : 'Exit time' }}</label><input v-model="P.daily.xt" dir="ltr" placeholder="05:00 PM" data-testid="p-xt" autocomplete="off">
        </template>
        <template v-else>
          <template v-if="type === 'visa'">
            <label>{{ locale === 'ar' ? 'نوع التأشيرة' : 'Visa type' }}</label><select v-model="P.visa.kind" data-testid="p-kind"><option v-for="k in VISA_KINDS" :key="k[0]" :value="k[0]">{{ locale === 'ar' ? k[1] : k[2] }}</option></select>
            <datalist id="countries-ar"><option v-for="c in COUNTRIES_AR" :key="c" :value="c" /></datalist><label>{{ locale === 'ar' ? 'الدولة (بالعربي)' : 'Country (Arabic)' }}</label><input v-model="P.visa.country" dir="rtl" list="countries-ar" data-testid="p-country" autocomplete="off">
            <label>{{ locale === 'ar' ? 'الدفع' : 'Payment' }}</label><select v-model="P.visa.pay" data-testid="p-pay"><option value="him">{{ locale === 'ar' ? 'عن طريق سموه' : 'Through His Highness' }}</option><option value="office">{{ locale === 'ar' ? 'عن طريق مكتب سموه' : "Through His Highness's office" }}</option></select>
            <label>{{ locale === 'ar' ? 'الجملة الأخيرة (علماً بأن...)' : 'Closing sentence' }}</label><select v-model="P.visa.g" data-testid="p-g"><option value="M">{{ locale === 'ar' ? 'علماً بأنه مرافق لعائلة الشيخ (ذكر / عدة أشخاص: بأنهم مرافقون)' : 'Accompanying the Sheikh\'s family (male; several people: plural)' }}</option><option value="F">{{ locale === 'ar' ? 'علماً بأنها مرافقة لعائلة الشيخ (أنثى، شخص واحد)' : 'Accompanying the Sheikh\'s family (female, one person)' }}</option><option value="pay">{{ locale === 'ar' ? 'الدفع فقط (بدون مرافق)' : 'Payment only (no accompanying wording)' }}</option><option value="man">{{ locale === 'ar' ? 'كتابة يدوية' : 'Write manually' }}</option></select>
            <template v-if="P.visa.g === 'man'"><label>{{ locale === 'ar' ? 'نص الجملة' : 'Sentence text' }}</label><input v-model="P.visa.txt" dir="rtl" data-testid="p-txt" autocomplete="off"></template>
          </template>
          <div v-for="(r, i) in prow" :key="i" class="card" style="margin:8px 0">
            <div style="position:relative"><input v-model="r.q" :data-testid="'p-pick' + i" :placeholder="locale === 'ar' ? 'اختيار موظف (اختياري): ابحث بالاسم أو الرقم' : 'Pick an employee (optional): search by name or ID'" autocomplete="off" @input="rowSearch(pkey, i, r.q)">
              <div v-if="(rowHits[pkey + i] || []).length" class="pick"><div v-for="h in rowHits[pkey + i]" :key="h.file_no" class="opt" :data-testid="'p-opt' + i" @click="rowPick(i, h)">{{ h.file_no }} - {{ h.name_en }}</div></div></div>
            <template v-if="type === 'covid'">
              <label>{{ locale === 'ar' ? 'الاسم' : 'Name' }}</label><input v-model="r.n" dir="ltr" :data-testid="'p-rn' + i" autocomplete="off">
              <label>{{ locale === 'ar' ? 'الجنس' : 'Gender' }}</label><select v-model="r.g" :data-testid="'p-rg' + i"><option>MALE</option><option>FEMALE</option></select>
              <label>{{ locale === 'ar' ? 'تاريخ الميلاد' : 'Date of birth' }}</label><DatePick v-model="r.d" :testid="'p-rd' + i" />
              <label>{{ locale === 'ar' ? 'رقم الهوية الإماراتية' : 'Emirates ID' }}</label><input v-model="r.id" dir="ltr" placeholder="784-0000-0000000-0" :data-testid="'p-rid' + i" autocomplete="off">
              <label>{{ locale === 'ar' ? 'الجنسية' : 'Nationality' }}</label><input v-model="r.c" dir="ltr" :data-testid="'p-rc' + i" autocomplete="off">
            </template>
            <template v-else>
              <label>{{ locale === 'ar' ? 'الاسم (بالعربي)' : 'Name (Arabic)' }}</label><input v-model="r.n" dir="rtl" :data-testid="'p-rn' + i" autocomplete="off">
              <label>{{ locale === 'ar' ? 'الجنسية (بالعربي)' : 'Nationality (Arabic)' }}</label><input v-model="r.nat" dir="rtl" :data-testid="'p-rnat' + i" autocomplete="off">
              <label>{{ locale === 'ar' ? 'رقم الجواز' : 'Passport no.' }}</label><input v-model="r.pp" dir="ltr" :data-testid="'p-rpp' + i" autocomplete="off">
            </template>
            <button v-if="P[pkey].rows.length > 1" type="button" class="btn o s" style="margin-top:6px" @click="delRow(i)">{{ locale === 'ar' ? 'حذف' : 'Remove' }}</button>
          </div>
          <div><button type="button" class="btn o s" data-testid="p-addrow" @click="addRow">+ {{ type === 'covid' ? (locale === 'ar' ? 'إضافة عامل' : 'Add worker') : (locale === 'ar' ? 'إضافة جواز' : 'Add passport') }}</button></div>
        </template>
      </template>
      <template v-else-if="!isFree(type)"><label>{{ t('emp.emp') }}</label>
      <div style="position:relative"><input v-model="empQ" data-testid="f-emp" :placeholder="t('emp.search')" autocomplete="off">
        <div v-if="hits.length" class="pick"><div v-for="h in hits" :key="h.file_no" class="opt" data-testid="emp-opt" @click="pick(h)">{{ h.file_no }} - {{ locale === 'ar' && h.name_ar ? h.name_ar : h.name_en }}</div></div></div></template>
      <template v-if="isAddr(type)">
        <label>{{ t('letters.addressee') }}</label>
        <select v-model="addressee" data-testid="f-addr"><option value="">—</option><option v-for="a in ADDRESSEES" :key="a.key" :value="a.key">{{ locale === 'ar' ? a.ar : a.en }}</option></select>
        <input v-if="['bank', 'embassy', 'other'].includes(addressee)" v-model="other" data-testid="f-other" :list="addressee === 'bank' ? 'banks' : 'saved-ad'" style="margin-top:8px" :placeholder="t('letters.addrFree')" autocomplete="off"><datalist v-if="['bank', 'embassy', 'other'].includes(addressee) && saved?.length" id="saved-ad"><option v-for="a in saved" :key="a.id" :value="a.name_en + ' · ' + a.name_ar" /></datalist><datalist v-if="addressee === 'bank'" id="banks"><option v-for="b in BANK_OPTIONS" :key="b" :value="b" /></datalist>
      </template>
      <template v-if="isAddr(type) || type === 'exp'"><label>{{ locale === 'ar' ? 'الجنس (he / she)' : 'Gender (he / she)' }}</label><select v-model="gender" data-testid="f-gender"><option value="">—</option><option value="m">he / his</option><option value="f">she / her</option></select></template>
      <template v-if="isForm(type)">
        <template v-for="f in ffields" :key="f.key">
          <label>{{ locale === 'ar' ? f.ar : f.en }}</label>
          <DatePick v-if="f.kind === 'd'" :model-value="extra[f.key] || null" @update:model-value="(v: string | null) => (extra[f.key] = v || '')" :testid="'x-' + f.key" />
          <select v-else-if="f.kind === 'sel'" v-model="extra[f.key]" :data-testid="'x-' + f.key"><option v-for="o in f.opts" :key="o[0]" :value="o[0]">{{ locale === 'ar' ? o[1] : o[2] }}</option></select>
          <EmpPick v-else-if="f.kind === 'emp'" :model-value="extra[f.key] || ''" @update:model-value="(v: string) => (extra[f.key] = v)" :testid="'x-' + f.key" />
          <span v-else-if="f.kind === 'airport'"><input v-model="extra[f.key]" list="nat-airports" :data-testid="'x-' + f.key" autocomplete="off" :placeholder="locale === 'ar' ? 'اكتب كود أو اسم المطار' : 'Type the airport code or name'"><datalist id="nat-airports"><option v-for="a in aps" :key="a.iata" :value="(a.city ? a.city + ' - ' : '') + a.name + ' (' + a.iata + ')'" /></datalist></span>
          <input v-else v-model="extra[f.key]" :data-testid="'x-' + f.key" autocomplete="off">
        </template>
        <div v-if="lvBad" class="err" data-testid="lv-order">{{ locale === 'ar' ? 'تاريخ العودة لا يمكن أن يكون قبل تاريخ السفر' : 'The end date cannot be before the start date' }}</div>
        <div v-if="lv" class="note" data-testid="lv-box"><div data-testid="lv-days">{{ locale === 'ar' ? 'أيام الإجازة المطلوبة' : 'Leave days requested' }}: <b>{{ lv.days }}</b> <span class="sub">{{ locale === 'ar' ? '(يوم السفر ويوم العودة أيام عمل)' : '(travel and return days are working days)' }}</span></div>
          <div data-testid="lv-balance">{{ locale === 'ar' ? 'الرصيد الحالي' : 'Balance now' }}: <b>{{ lv.balance }}</b> · {{ locale === 'ar' ? 'بعد الإجازة' : 'after' }}: <b>{{ lv.balance_after }}</b><span v-if="!lv.paid" class="sub"> ({{ locale === 'ar' ? 'لا تُخصم من الرصيد' : 'not deducted' }})</span></div>
          <div v-if="lv.overlap_days.length" class="err" data-testid="lv-overlap">{{ locale === 'ar' ? 'تنبيه: تتداخل مع إجازة معتمدة في الأيام' : 'Warning: overlaps approved leave on' }} <span dir="ltr">{{ lv.overlap_days.slice(0, 8).join(', ') }}</span></div>
          <div v-if="lv.needs_exception"><div class="err" data-testid="lv-max">{{ locale === 'ar' ? `يتجاوز ${lv.max2y} يومًا كل سنتين (${lv.total2y}). يلزم استثناء من المكتب بسبب مكتوب.` : `Over ${lv.max2y} days in two years (${lv.total2y}). An exception from the office with a written reason is needed.` }}</div>
            <label>{{ locale === 'ar' ? 'سبب الاستثناء' : 'Exception reason' }}</label><input v-model="exc" data-testid="lv-exc" autocomplete="off"></div></div>
      </template>
      <div v-if="expired" class="note" data-testid="pp-expired"><b>{{ t('letters.ppExpired') }}</b>
        <label>{{ t('letters.newPp') }}</label><input v-model="newPp" data-testid="f-newpp" dir="ltr" autocomplete="off"></div>
      <div v-if="err" ref="errBox" class="err" data-testid="err">{{ err }}</div>
      <div class="row" style="margin-top:14px"><button class="btn" data-testid="create" :disabled="busy" @click="go">{{ t('letters.create') }}</button></div>
    </div>
    <div class="nlpv" data-testid="live-preview"><div class="nlpz"><div class="a4 nlp">
      <img :src="'/api/letterhead/top'" class="lh" alt=""><img :src="'/api/letterhead/foot'" class="lf" alt="">
      <div class="nlpbody">
        <div class="nlpt" data-testid="pv-type">{{ type ? typeLabel(type, locale) : '&mdash;' }}</div>
        <div v-for="(r, i) in pvRows" :key="i" class="nlpr" data-testid="pv-row"><span>{{ r[0] }}</span><b>{{ r[1] }}</b></div>
        <div v-if="!pvRows.length" class="nlph" data-testid="pv-hint">{{ t('letters.pvHint') }}</div>
      </div>
    </div></div></div>
    </div>
  </div>
</template>
