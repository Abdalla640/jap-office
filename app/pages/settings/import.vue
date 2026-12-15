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
// Bulk document archive upload
const docs = ref<any>(null); const docBatch = ref(''); let docFiles: any[] = []
async function pickDocs(e: Event) {
  docs.value = null; err.value = ''; docBatch.value = ''; docFiles = []
  const list = Array.from((e.target as HTMLInputElement).files || []).slice(0, 200)
  for (const f of list) { const raw = await new Promise<string>((res, rej) => { const r = new FileReader(); r.onload = () => res(String(r.result)); r.onerror = rej; r.readAsDataURL(f) }); const mime = /\.pdf$/i.test(f.name) ? 'application/pdf' : /\.png$/i.test(f.name) ? 'image/png' : 'image/jpeg'; docFiles.push({ name: f.name, data: raw.replace(/^data:[^;]*;base64,/, `data:${mime};base64,`) }) }
  if (!docFiles.length) return
  try { docs.value = await $fetch('/api/documents-bulk', { method: 'POST', body: { files: docFiles, dry_run: true } }) } catch { err.value = ar.value ? 'فشلت المعاينة' : 'Preview failed' }
}
async function applyDocs() { busy.value = true; err.value = ''; try { const r: any = await $fetch('/api/documents-bulk', { method: 'POST', body: { files: docFiles } }); docBatch.value = r.batch; msg.value = (ar.value ? 'تم رفع ' : 'Uploaded ') + r.matched + (ar.value ? ' · تخطي ' : ' · skipped ') + r.skipped + (r.duplicates ? (ar.value ? ' (منها مكرر ' : ' (of which duplicates ') + r.duplicates + ')' : ''); docs.value = null } catch { err.value = ar.value ? 'فشل الرفع، لم يتغير شيء' : 'Upload failed, nothing was changed' } finally { busy.value = false } }
async function undoDocs() { busy.value = true; err.value = ''; try { const r: any = await $fetch(`/api/documents-bulk/${docBatch.value}`, { method: 'DELETE' }); msg.value = (ar.value ? 'تم التراجع عن ' : 'Undone ') + r.removed; docBatch.value = '' } catch { err.value = ar.value ? 'فشل التراجع' : 'Undo failed' } finally { busy.value = false } }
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
    <div class="card" style="margin-top:14px"><b>{{ ar ? 'رفع أرشيف المستندات بالجملة' : 'Bulk document archive upload' }}</b><div class="sub" style="margin-top:4px">{{ ar ? 'سمّ كل ملف برقم الملف ثم نوع المستند: 1234_passport.jpg أو 1234_residence.pdf (حتى 2 ميجا للملف، والصورة الشخصية صورة فقط) — المعاينة أولًا، ويمكن التراجع عن الدفعة كاملة.' : 'Name each file with the file number then the document kind: 1234_passport.jpg or 1234_residence.pdf (up to 2 MB per file; the personal photo must be an image) — preview first, the whole batch can be undone.' }}</div>
      <input type="file" accept="image/jpeg,image/png,application/pdf,.pdf" multiple data-testid="bulk-file" style="margin-top:8px" @change="pickDocs">
      <div v-if="docs" data-testid="bulk-prev" style="margin-top:8px"><div>{{ ar ? 'مطابق' : 'Matched' }}: {{ docs.matched }} · {{ ar ? 'متخطى' : 'Skipped' }}: {{ docs.skipped }}<template v-if="docs.duplicates"> · {{ ar ? 'مكرر (لن يُرفع)' : 'Duplicate (will not upload)' }}: {{ docs.duplicates }}</template></div>
        <div v-for="(s, i) in docs.sample" :key="i" class="sub" dir="ltr">{{ s.name }} → {{ s.file_no }} / {{ s.kind }}</div>
        <button class="btn" style="margin-top:8px" data-testid="bulk-apply" :disabled="busy || !docs.matched" @click="applyDocs">{{ ar ? 'رفع' : 'Upload' }} {{ docs.matched }}</button></div>
      <button v-if="docBatch" class="btn d" style="margin-top:8px" data-testid="bulk-undo" :disabled="busy" @click="undoDocs">{{ ar ? 'تراجع عن الدفعة' : 'Undo batch' }}</button></div>
  </div>
</template>
