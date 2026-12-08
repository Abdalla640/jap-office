<script setup lang="ts">
const { t } = useI18n()
const f = reactive({ current: '', next: '', again: '' }); const msg = ref(''); const ok = ref(false)
async function go() {
  ok.value = false
  if (f.next !== f.again) { msg.value = t('set.mismatch'); return }
  try { await $fetch('/api/auth/password', { method: 'POST', body: { current: f.current, next: f.next } }); ok.value = true; msg.value = t('set.pwChanged'); f.current = f.next = f.again = '' }
  catch (e: any) { msg.value = e?.statusCode === 403 ? t('set.wrongCurrent') : t('set.invalid') }
}
</script>
<template>
  <div><div class="top"><div><h1><UIcon name="i-lucide-key-round" class="ic" />{{ t('set.password') }}</h1><div class="sub">{{ t('set.pwNote') }}</div></div></div>
    <div class="card" style="max-width:420px">
      <label>{{ t('set.current') }}</label><PwInput v-model="f.current" data-testid="pw-cur" autocomplete="current-password" />
      <label>{{ t('set.newPw') }}</label><PwInput v-model="f.next" data-testid="pw-new" autocomplete="new-password" />
      <label>{{ t('set.again') }}</label><PwInput v-model="f.again" data-testid="pw-again" autocomplete="new-password" />
      <div class="row" style="margin-top:12px"><button class="btn" data-testid="pw-save" @click="go"><UIcon name="i-lucide-check" class="ic" />{{ t('form.save') }}</button></div>
      <div v-if="msg" :style="{ color: ok ? '#2E7D5B' : '#B3392F', marginTop: '8px' }" data-testid="pw-msg">{{ msg }}</div>
    </div>
  </div>
</template>
