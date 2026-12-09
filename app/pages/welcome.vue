<script setup lang="ts">
definePageMeta({ layout: 'blank' as any })
const { locale } = useI18n(); const localePath = useLocalePath()
useHead({ htmlAttrs: { lang: locale, dir: computed(() => (locale.value === 'ar' ? 'rtl' : 'ltr')) } })
const ar = computed(() => locale.value === 'ar')
</script>
<template>
  <div class="land">
    <div class="lstrip"></div>
    <img src="/logo.png" alt="JAP" class="lseal" data-testid="land-seal">
    <div class="lname">{{ ar ? 'مكتب قصر جبل علي' : 'Jebel Ali Palace Office' }}</div>
    <div class="lsub">JEBEL ALI PALACE OFFICE</div>
    <div class="lrule"></div>
    <div class="ldesc">{{ ar ? 'نظام إدارة الموارد البشرية وشؤون الموظفين والخطابات الرسمية' : 'Human resources, employee affairs and official letters management system' }}</div>
    <NuxtLink :to="localePath('/login')" class="lbtn" data-testid="land-login">{{ ar ? 'تسجيل الدخول' : 'Sign in' }}</NuxtLink>
    <div class="lnote">{{ ar ? 'نظام داخلي — الدخول للمخوَّلين فقط' : 'Internal system — authorized access only' }}</div>
    <div class="lfoot" data-testid="land-foot">كل الحقوق محفوظة لمكتب قصر جبل علي — تم التطوير خلال فريق codeixi<br><span dir="ltr">All rights reserved to Jebel Ali Palace Office — Developed by codeixi team</span></div>
  </div>
</template>
<style scoped>
.land{position:fixed;inset:0;overflow:auto;background:linear-gradient(160deg,#0b1220 55%,#16233d);display:flex;flex-direction:column;align-items:center;justify-content:center;gap:22px;text-align:center;padding:40px 20px 70px}
.lstrip{position:absolute;top:0;left:0;right:0;height:6px;background:linear-gradient(90deg,#d4af37,transparent,#d4af37)}
.lseal{width:min(230px,52vw);filter:drop-shadow(0 10px 30px rgba(0,0,0,.5));margin-top:auto}
.lname{color:#f3e9c8;font-size:clamp(24px,4.6vw,34px);font-weight:700}
.lsub{color:#8fa1bd;font-size:clamp(11px,1.8vw,15px);letter-spacing:3px}
.lrule{width:70px;height:2px;background:#d4af37}
.ldesc{color:#c8d2e2;font-size:clamp(13px,2.2vw,16px);max-width:560px;line-height:1.9}
.lbtn{margin-top:18px;background:#d4af37;color:#0b1220;text-decoration:none;font-weight:700;font-size:16px;padding:13px 46px;border-radius:10px}
.lbtn:hover{filter:brightness(1.07)}
.lnote{margin-top:auto;color:#5d6b85;font-size:12px;padding-top:24px}
.lfoot{color:#7c8aa5;font-size:12px;line-height:1.7;margin-top:8px;padding-bottom:6px}
@media (max-height:640px){
  .land{gap:14px;padding-top:20px;padding-bottom:20px}
  .lseal{width:min(150px,34vw)}
  .lnote{padding-top:10px}
}
</style>
