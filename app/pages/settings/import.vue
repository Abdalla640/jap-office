<script setup lang="ts">
const { locale } = useI18n(); const ar = computed(() => locale.value === 'ar')
const prev = ref<any>(null); const err = ref(''); const msg = ref(''); const busy = ref(false); let csv = ''
async function pick(e: Event) {
  prev.value = null; err.value = ''; msg.value = ''
  const f = (e.target as HTMLInputElement).files?.[0]; if (!f) return
  csv = await f.text()
  try { prev.value = await $fetch('/api/import/preview', { method: 'POST', body: { csv } }) } catch { err.value = ar.value ? 'الملف غير صالح أو لا يحتوي موظفين' : 'The file is not valid or has no employees' }
}
async function apply() { busy.value = true; err.value = ''; try { const r: any = await $fetch('/api/import/apply', { method: 'POST', body: { csv } }); msg.value = (ar.value ? 'تم استيراد ' : 'Imported ') + r.imported; prev.value = null } catch { err.value = ar.value ? 'فشل الاستيراد، لم يتغير شيء' : 'Import failed, nothing was changed' } finally { busy.value = false } }
</script>
<template>
  <div><div class="top"><div><h1><UIcon name="i-lucide-file-up" class="ic" />{{ ar ? 'استيراد موظفين من CSV' : 'Import employees from CSV' }}</h1><div class="sub">{{ ar ? 'معاينة أولًا. يضيف الأرقام الجديدة فقط ولا يغيّر أي موظف موجود، والجنس يبقى فارغًا.' : 'Preview first. Adds new file numbers only, never changes an existing employee, gender stays empty.' }}</div></div></div>
    <div class="card"><input type="file" accept=".csv,text/csv" data-testid="im-file" @change="pick"></div>
    <div v-if="err" class="err" data-testid="im-err">{{ err }}</div><div v-if="msg" class="ok" data-testid="im-msg">{{ msg }}</div>
    <div v-if="prev" class="card" data-testid="im-prev">
      <div dir="ltr" style="text-align:start"><div data-testid="im-new">{{ ar ? 'جديد' : 'New' }}: {{ prev.new }}</div><div>{{ ar ? 'موجود (يُتخطى)' : 'Already exist (skipped)' }}: {{ prev.existing }}</div><div>{{ ar ? 'رقم غير صالح' : 'Bad ID' }}: {{ prev.bad_id }} · {{ ar ? 'بدون اسم' : 'No name' }}: {{ prev.no_name }} · {{ ar ? 'مكرر' : 'Duplicate' }}: {{ prev.duplicate }}</div>
        <div v-for="(n, k) in prev.fields" :key="k" class="sub">{{ k }}: {{ n }}</div></div>
      <div class="tw" style="margin-top:8px"><table><tr><th>File no.</th><th>Name</th><th>Job</th><th>Nationality</th></tr><tr v-for="r in prev.sample" :key="r.file_no" data-testid="im-row"><td>{{ r.file_no }}</td><td>{{ r.name_en }}</td><td>{{ r.job_title }}</td><td>{{ r.nationality }}</td></tr></table></div>
      <button class="btn" style="margin-top:8px" data-testid="im-apply" :disabled="busy || !prev.new" @click="apply">{{ ar ? 'استيراد' : 'Import' }} {{ prev.new }}</button></div>
  </div>
</template>
