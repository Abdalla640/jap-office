<script setup lang="ts">
definePageMeta({ layout: 'blank' as any })
const { t, locale } = useI18n(); const localePath = useLocalePath(); const switchLocalePath = useSwitchLocalePath()
const f = reactive({ username: '', password: '', remember: false }); const err = ref(''); const busy = ref(false)
useHead({ htmlAttrs: { lang: locale, dir: computed(() => (locale.value === 'ar' ? 'rtl' : 'ltr')) } })
async function go() { if (busy.value) return; busy.value = true; err.value = ''
  try { const me = await $fetch<any>('/api/auth/login', { method: 'POST', body: f }); useNuxtData('me').data.value = me; await navigateTo(localePath(me?.role === 'manager' ? '/manager' : '/')) } catch (e: any) { err.value = e?.statusCode === 401 ? t('login.error') : e?.statusCode === 429 ? t('login.locked') : t('login.server') } finally { busy.value = false } }
</script>
<template>
  <div class="gate"><div class="bx">
    <div style="text-align:center"><img src="/logo.png" alt="JAP" class="lg-seal"></div>
    <div style="text-align:center;font-weight:700;font-size:18px;margin-bottom:4px;color:#0b1220">{{ t('login.heading') }}</div>
    <div style="text-align:center;color:#64748b;font-size:13px;margin-bottom:16px">{{ t('login.title') }}</div>
    <label>{{ t('login.username') }}</label><input v-model="f.username" data-testid="u" autocomplete="username">
    <label>{{ t('login.password') }}</label><PwInput v-model="f.password" data-testid="p" autocomplete="current-password" @keyup.enter="go" />
    <label style="display:flex;gap:8px;align-items:center;margin-top:10px;font-weight:400"><input v-model="f.remember" type="checkbox" data-testid="remember" style="width:auto;margin:0">{{ t('login.remember') }}</label>
    <div data-testid="err" style="color:#b91c1c;font-size:12px;min-height:18px">{{ err }}</div>
    <button data-testid="submit" :disabled="busy" @click="go">{{ busy ? '…' : t('login.submit') }}</button>
    <NuxtLink :to="switchLocalePath(locale === 'ar' ? 'en' : 'ar')" style="display:block;text-align:center;margin-top:10px;font-size:12px;color:#64748b" data-testid="lang">{{ t('lang') }}</NuxtLink>
  </div></div>
</template>
