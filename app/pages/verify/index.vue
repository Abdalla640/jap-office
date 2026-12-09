<script setup lang="ts">
// Public letter verification (QR target). Arabic-first, branded, formal.
const route = useRoute()
definePageMeta({ layout: false })
useHead({ htmlAttrs: { lang: 'ar', dir: 'rtl' }, title: 'التحقق من صحة الخطاب - مكتب قصر جبل علي' })
const ref0 = ref(String(route.query.ref || '')); const res = ref<any>(null); const busy = ref(false)
async function check() { if (!ref0.value.trim()) return; busy.value = true; res.value = await $fetch('/api/verify', { query: { ref: ref0.value.trim() } }).catch((e: any) => (e?.statusCode === 503 ? { found: false, unavailable: true } : { found: false })); busy.value = false }
if (ref0.value) await check()
const fmt = (s: string) => { const d = new Date(new Date(s).toLocaleString('en-US', { timeZone: 'Asia/Dubai' })); const p = (n: number) => String(n).padStart(2, '0'); return `${p(d.getDate())}/${p(d.getMonth() + 1)}/${d.getFullYear()}` }
</script>
<template>
  <div class="vp">
    <div class="vc2">
      <div class="vhd"><img src="/logo.png" alt="Jebel Ali Palace Office"><div class="vhd-t"><b>مكتب قصر جبل علي</b><span dir="ltr">JEBEL ALI PALACE OFFICE</span></div></div>
      <div class="vbd">
        <h1 class="vt">التحقق من صحة الخطاب</h1>
        <p class="vsub" dir="ltr">Letter verification</p>
        <p class="vnote">أدخل رقم المرجع الموضح أسفل رمز الاستجابة السريعة في الخطاب<br><span dir="ltr">Enter the reference number shown under the letter's QR code</span></p>
        <div class="vrow"><input v-model="ref0" dir="ltr" data-testid="v-ref" placeholder="Ref:JAP/OUT/2026/0101/0001" @keyup.enter="check">
          <button class="vbtn" data-testid="v-go" :disabled="busy || !ref0.trim()" @click="check">{{ busy ? '…' : 'تحقق' }}</button></div>
        <div v-if="res" class="vres" data-testid="v-res">
          <div v-if="res.unavailable" class="vst down" data-testid="v-down"><i>!</i><div><b>الخدمة غير متاحة مؤقتًا</b><p>يرجى المحاولة بعد قليل.<br><span dir="ltr">The service is temporarily unavailable. Please try again later.</span></p></div></div>
          <div v-else-if="res.found && res.status === 'issued'" class="vst ok" data-testid="v-valid"><i>✓</i><div><b>خطاب صحيح وصادر عن مكتب قصر جبل علي</b><p><span dir="ltr">This letter was issued by Jebel Ali Palace Office and is valid.</span></p><p class="vref" dir="ltr">{{ res.ref }} · {{ fmt(res.issued_at) }}</p></div></div>
          <div v-else-if="res.found" class="vst bad" data-testid="v-void"><i>✕</i><div><b>هذا الخطاب ملغى</b><p><span dir="ltr">This letter has been cancelled.</span></p><p class="vref" dir="ltr">{{ res.ref }}</p></div></div>
          <div v-else class="vst bad" data-testid="v-none"><i>✕</i><div><b>لا يوجد خطاب بهذا الرقم</b><p>تأكد من كتابة الرقم كما يظهر أسفل رمز الاستجابة السريعة.<br><span dir="ltr">No letter was found with this reference. Please check the number under the QR code.</span></p></div></div>
        </div>
      </div>
      <div class="vft">نظام التحقق الرسمي · مكتب قصر جبل علي<br><span dir="ltr">Official verification service · Jebel Ali Palace Office</span></div>
    </div>
  </div>
</template>
