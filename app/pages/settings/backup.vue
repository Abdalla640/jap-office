<script setup lang="ts">
const { locale } = useI18n(); const ar = computed(() => locale.value === 'ar')
const file = ref<File | null>(null); const info = ref<any>(null); const msg = ref(''); const err = ref(''); const confirm = ref(''); const busy = ref(false); let parsed: any = null
async function pick(e: Event) {
  err.value = ''; msg.value = ''; info.value = null; parsed = null
  const f = (e.target as HTMLInputElement).files?.[0]; file.value = f || null; if (!f) return
  try { const j = JSON.parse(await f.text()); if (j?.format !== 'jap-backup') throw new Error('x'); parsed = j; info.value = { at: j.created_at, counts: Object.fromEntries(Object.entries(j.tables || {}).map(([k, v]: any) => [k, v.length])) } } catch { err.value = ar.value ? 'الملف ليس نسخة احتياطية صحيحة' : 'This file is not a valid backup' }
}
async function restore() { busy.value = true; err.value = ''; try { await $fetch('/api/backup/restore', { method: 'POST', body: { backup: parsed } }); msg.value = ar.value ? 'تمت الاستعادة' : 'Restored'; confirm.value = '' } catch { err.value = ar.value ? 'فشلت الاستعادة، لم يتغير شيء' : 'Restore failed, nothing was changed' } finally { busy.value = false } }
const { data: bk, refresh: bkRefresh } = await useFetch<any>('/api/backup/email', { headers: useRequestHeaders(['cookie']) })
const { data: me } = useNuxtData('me')
const bkMsg = ref('')
async function sendNow() { bkMsg.value = ''; const r: any = await $fetch('/api/backup/email', { method: 'POST' }); bkMsg.value = r.status === 'sent' ? t('bk.sentOk') : r.status === 'filed' ? t('bk.filed') : t('bk.sentFail'); await bkRefresh() }
const fmtT = (s: string) => { if (!s) return ''; const iso = String(s).replace(' ', 'T'); const d = new Date(/Z$|[+-]\d{2}:\d{2}$/.test(iso) ? iso : iso + '+04:00'); return d.toLocaleString('sv', { timeZone: 'Asia/Dubai' }).slice(0, 16) }
const { t } = useI18n()
</script>
<template>
  <div><div class="top"><div><h1><UIcon name="i-lucide-database-backup" class="ic" />{{ ar ? 'نسخة احتياطية واستعادة' : 'Backup and restore' }}</h1></div></div>
    <div class="card"><strong>{{ ar ? 'تنزيل نسخة احتياطية' : 'Download a backup' }}</strong>
      <div class="sub">{{ ar ? 'تنزيل فقط. الملف لا يحتوي على حسابات الدخول أو كلمات المرور.' : 'Download only. The file holds no logins or passwords.' }}</div>
      <a class="btn" style="margin-top:8px;display:inline-block" href="/api/backup" data-testid="bk-download">{{ ar ? 'تنزيل' : 'Download' }}</a></div>
    <div class="card"><strong>{{ ar ? 'استعادة من نسخة' : 'Restore from a backup' }}</strong>
      <div class="sub">{{ ar ? 'تستبدل بيانات الموظفين والخطابات الحالية. تُحفظ نسخة أمان من البيانات الحالية قبل الاستعادة.' : 'Replaces the current employees and letters. A safety copy of the current data is saved first.' }}</div>
      <input type="file" accept=".json,application/json" data-testid="bk-file" style="margin-top:8px" @change="pick">
      <div v-if="info" data-testid="bk-info" class="sub" style="margin-top:8px"><div dir="ltr">{{ info.at }}</div><div v-for="(n, k) in info.counts" :key="k" dir="ltr">{{ k }}: {{ n }}</div></div>
      <div v-if="info" style="margin-top:8px"><label>{{ ar ? 'اكتب RESTORE للتأكيد' : 'Type RESTORE to confirm' }}</label><input v-model="confirm" data-testid="bk-confirm" dir="ltr" autocomplete="off">
        <button class="btn" style="margin-top:8px" data-testid="bk-restore" :disabled="confirm !== 'RESTORE' || busy" @click="restore">{{ ar ? 'استعادة' : 'Restore' }}</button></div>
      <div v-if="msg" class="ok" data-testid="bk-msg">{{ msg }}</div><div v-if="err" class="err" data-testid="bk-err">{{ err }}</div></div>
    <div class="card" data-testid="bk-weekly"><strong>{{ t('bk.weekly') }}</strong>
      <div class="sub">{{ t('bk.weeklySub') }}</div>
      <div class="sub" style="margin-top:6px">{{ bk?.smtp ? t('bk.smtpOn') : t('bk.smtpOff') }}</div>
      <div class="dr" style="margin-top:8px"><div class="l">{{ t('bk.to') }}</div><div class="ltr" dir="ltr" data-testid="bk-to">{{ bk?.to }}</div></div>
      <div class="dr"><div class="l">{{ t('bk.nextDue') }}</div><div class="ltr" dir="ltr" data-testid="bk-due">{{ fmtT(bk?.nextDue) }}</div></div>
      <div v-if="bk?.last" class="dr"><div class="l">{{ t('bk.lastSent') }}</div><div class="ltr" dir="ltr" data-testid="bk-last">{{ fmtT(bk.last.sent_at) }} · {{ bk.last.status === 'sent' ? t('bk.sentOk') : bk.last.status === 'filed' ? t('bk.filed') : t('bk.sentFail') }}</div></div>
      <button v-if="me?.role === 'office'" class="btn o" style="margin-top:8px" data-testid="bk-sendnow" @click="sendNow">{{ t('bk.sendNow') }}</button>
      <span v-if="bkMsg" class="sub" style="margin-inline-start:8px" data-testid="bk-sendmsg">{{ bkMsg }}</span></div>
  </div>
</template>
