<script setup lang="ts">
definePageMeta({ layout: 'default' })
const { t } = useI18n()
const msgs = ref<{ role: string; text: string }[]>([
  { role: 'bot', text: 'أهلًا بك في مساعد مكتب قصر جبل علي. اسألني عن الموظفين والإقامات والجوازات والإجازات، أو أي سؤال عام، وأرفق صورة مستند لاستخراج بياناته.' }
])
const q = ref('')
const busy = ref(false)
const fileEl = ref<HTMLInputElement>()
const box = ref<HTMLElement>()
async function send() {
  const msg = q.value.trim()
  const f = fileEl.value?.files?.[0]
  if (!msg && !f) return
  msgs.value.push({ role: 'me', text: msg || '📎 ' + (f?.name || '') })
  q.value = ''
  busy.value = true
  try {
    const fd = new FormData()
    fd.append('message', msg)
    // Recent turns so corrections like «لا غلط» have context (server caps at 8).
    const hist = msgs.value.slice(0, -1).slice(-8).map(m => ({ role: m.role === 'bot' ? 'model' : 'user', text: m.text }))
    if (hist.length) fd.append('history', JSON.stringify(hist))
    if (f) fd.append('file', f)
    const r = await $fetch<any>('/api/assistant', { method: 'POST', body: fd })
    msgs.value.push({ role: 'bot', text: r.reply })
  } catch {
    msgs.value.push({ role: 'bot', text: 'حدث خطأ، حاول مرة أخرى.' })
  }
  busy.value = false
  if (fileEl.value) fileEl.value.value = ''
  nextTick(() => { box.value && (box.value.scrollTop = box.value.scrollHeight) })
}
</script>
<template>
  <h2>{{ t('nav.assistant') }} <span class="tag t-warn" style="vertical-align:3px">{{ t('assistant.trial') }}</span></h2>
  <div class="card" style="max-width:760px;display:flex;flex-direction:column;gap:10px;height:calc(100vh - 210px)">
    <div ref="box" style="flex:1;overflow:auto;display:flex;flex-direction:column;gap:8px;padding:4px">
      <div v-for="(m, i) in msgs" :key="i" :class="['msg', m.role]" style="white-space:pre-line">{{ m.text }}</div>
      <div v-if="busy" class="msg bot"><span class="skl" style="width:60%"></span></div>
    </div>
    <div style="display:flex;gap:8px;align-items:center;border-top:1px solid var(--line);padding-top:10px">
      <input ref="fileEl" type="file" accept="image/*,.pdf" style="display:none" @change="send">
      <button class="btn" style="background:#fff;color:var(--navy);border:1px solid var(--line);padding:8px 12px" data-testid="ai-attach" :data-tip="t('assistant.attach')" @click="fileEl?.click()">📎</button>
      <input v-model="q" :placeholder="t('assistant.ph')" style="flex:1" data-testid="ai-input" @keyup.enter="send">
      <button class="btn" style="padding:8px 18px" data-testid="ai-send" @click="send">{{ t('assistant.send') }}</button>
    </div>
  </div>
</template>
<style scoped>
.msg{max-width:82%;padding:9px 14px;border-radius:14px;font-size:14px;line-height:1.8}
.msg.me{align-self:flex-start;background:var(--navy);color:#fff;border-end-start-radius:4px}
.msg.bot{align-self:flex-end;background:var(--bg);border:1px solid var(--line);border-end-end-radius:4px}
</style>
