<script setup lang="ts">
const { locale } = useI18n(); const ar = computed(() => locale.value === 'ar')
const v = ref(Date.now()); const err = ref(''); const msg = ref(''); const busy = ref(false)
const KINDS = [['top', 'Top (header)', 'الرأس (أعلى الصفحة)'], ['foot', 'Footer', 'التذييل (أسفل الصفحة)']] as const
function read(f: File): Promise<string> { return new Promise((res, rej) => { const r = new FileReader(); r.onload = () => res(String(r.result)); r.onerror = rej; r.readAsDataURL(f) }) }
async function pick(kind: string, e: Event) {
  err.value = ''; msg.value = ''; const f = (e.target as HTMLInputElement).files?.[0]; if (!f) return
  busy.value = true
  try { await $fetch(`/api/letterhead/${kind}`, { method: 'POST', body: { data: await read(f) } }); v.value = Date.now(); msg.value = ar.value ? 'تم تغيير الصورة' : 'Image replaced' } catch { err.value = ar.value ? 'الصورة غير صالحة (JPEG أو PNG حتى 2 ميجا)' : 'Invalid image (JPEG or PNG, up to 2 MB)' } finally { busy.value = false; (e.target as HTMLInputElement).value = '' }
}
async function reset(kind: string) { busy.value = true; try { await $fetch(`/api/letterhead/${kind}/reset`, { method: 'POST' }); v.value = Date.now(); msg.value = ar.value ? 'رجعت الصورة المعتمدة' : 'Back to the approved image' } finally { busy.value = false } }
</script>
<template>
  <div><div class="top"><div><h1><UIcon name="i-lucide-image" class="ic" />{{ ar ? 'ورق المكتب (الرأس والتذييل)' : 'Letterhead images' }}</h1><div class="sub">{{ ar ? 'الصور المعتمدة هي الأساس. يمكنك رفع بديل، وزر الرجوع يعيد المعتمد. يسري التغيير على كل الخطابات والطلبات (المعاينة وPDF).' : 'The approved images are the default. Upload a replacement; reset returns the approved one. Applies to all letters and requests (preview and PDF).' }}</div></div></div>
    <div v-for="k in KINDS" :key="k[0]" class="card" :data-testid="'lh-' + k[0]"><strong>{{ ar ? k[2] : k[1] }}</strong>
      <div style="margin:8px 0;background:#fff;border:1px solid #e5e2d8"><img :src="`/api/letterhead/${k[0]}?v=${v}`" :data-testid="'lh-img-' + k[0]" style="width:100%;display:block" alt=""></div>
      <div class="row" style="gap:8px"><input type="file" accept="image/jpeg,image/png" :data-testid="'lh-file-' + k[0]" @change="pick(k[0], $event)"><button class="btn o" :data-testid="'lh-reset-' + k[0]" :disabled="busy" @click="reset(k[0])">{{ ar ? 'رجوع للمعتمد' : 'Reset to approved' }}</button></div></div>
    <div v-if="msg" class="ok" data-testid="lh-msg">{{ msg }}</div><div v-if="err" class="err" data-testid="lh-err">{{ err }}</div>
  </div>
</template>
