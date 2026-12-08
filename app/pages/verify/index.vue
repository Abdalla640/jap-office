<script setup lang="ts">
// One formal bilingual page (Arabic + English together). Office letterhead, no stamp.
const route = useRoute()
definePageMeta({ layout: false })
const ref0 = ref(String(route.query.ref || '')); const res = ref<any>(null); const busy = ref(false)
async function check() { busy.value = true; res.value = await $fetch('/api/verify', { query: { ref: ref0.value.trim() } }).catch((e: any) => (e?.statusCode === 503 ? { found: false, unavailable: true } : { found: false })); busy.value = false }
if (ref0.value) await check()
const fmt = (s: string) => { const d = new Date(new Date(s).toLocaleString('en-US', { timeZone: 'Asia/Dubai' })); const p = (n: number) => String(n).padStart(2, '0'); return `${p(d.getDate())}/${p(d.getMonth() + 1)}/${d.getFullYear()}` }
</script>
<template>
  <div class="vp"><div class="card vc"><img src="/logo.png" alt="Jebel Ali Palace Office" style="display:block;margin:0 auto 8px;max-width:60%;max-height:90px">
    <h2 class="vt">التحقق من صحة الخطاب<br><span dir="ltr">Letter verification</span></h2>
    <p class="sub vs">أدخل رقم المرجع الموضح أسفل رمز الاستجابة السريعة<br><span dir="ltr">Enter the reference number shown under the QR code</span></p>
    <input v-model="ref0" dir="ltr" data-testid="v-ref" placeholder="Ref:JAP/OUT/2026/0101/0001" @keyup.enter="check">
    <button class="btn" data-testid="v-go" :disabled="busy || !ref0" style="margin-top:10px" @click="check">تحقق / Verify</button>
    <div v-if="res" data-testid="v-res" style="margin-top:14px">
      <div v-if="res.unavailable" class="note" style="color:var(--bad)" data-testid="v-down">الخدمة غير متاحة مؤقتاً، يرجى المحاولة لاحقاً.<br><span dir="ltr">The service is temporarily unavailable. Please try again later.</span></div>
      <div v-else-if="res.found && res.status === 'issued'" class="note" style="color:var(--ok)" data-testid="v-valid">✔ هذا الخطاب صادر عن مكتب قصر جبل علي وهو صحيح.<br><span dir="ltr">✔ This letter was issued by Jebel Ali Palace Office and is valid.</span><br><span dir="ltr"><b>{{ res.ref }}</b> · {{ fmt(res.issued_at) }}</span></div>
      <div v-else-if="res.found" class="note" style="color:var(--bad)" data-testid="v-void">✖ هذا الخطاب ملغى.<br><span dir="ltr">✖ This letter has been cancelled.</span></div>
      <div v-else class="note" style="color:var(--bad)" data-testid="v-none">✖ لا يوجد خطاب بهذا الرقم.<br><span dir="ltr">✖ No letter was found with this reference.</span></div></div></div></div>
</template>
