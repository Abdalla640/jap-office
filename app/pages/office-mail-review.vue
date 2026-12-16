<script setup lang="ts">
// Office-mail automation: connection status, review queue, approval outbox.
// Office role only (APIs enforce it too). Tickets are parked: a ticket
// attachment waits here in review, it is never filed automatically.
const { data, refresh } = await useFetch<{ count: number, items: any[] }>('/api/office-mail/review')
const { data: st } = await useFetch<any>('/api/office-mail/status')
const { data: outbox, refresh: refreshOutbox } = await useFetch<{ items: any[] }>('/api/office-mail/outbox')
const fileNo = ref<Record<number, string>>({})
const busy = ref(0)
const msg = ref('')
const draft = ref({ to_email: '', subject: '', body: '' })
async function resolve(id: number, action: string) {
  busy.value = id; msg.value = ''
  try {
    await $fetch(`/api/office-mail/review/${id}`, {
      method: 'POST',
      body: { action, file_no: fileNo.value[id] || '', kind: action === 'document' ? 'other' : undefined },
    })
    await refresh()
  } catch { msg.value = 'لم يتم الحفظ — تأكد من رقم الملف وحاول مرة أخرى.' }
  finally { busy.value = 0 }
}
async function prepare() {
  msg.value = ''
  try {
    await $fetch('/api/office-mail/outbox', { method: 'POST', body: draft.value })
    draft.value = { to_email: '', subject: '', body: '' }
    await refreshOutbox()
  } catch { msg.value = 'لم تُحفظ الرسالة — تأكد من البريد والعنوان والنص.' }
}
async function approve(id: number) {
  busy.value = id; msg.value = ''
  try {
    const r: any = await $fetch(`/api/office-mail/outbox/${id}`, { method: 'POST', body: { action: 'approve' } })
    msg.value = r.status === 'sent' ? 'تم الإرسال وسُجّل في سجل الإرسال.'
      : r.error ? `اعتُمدت ولم تُرسل: ${r.error}` : 'اعتُمدت، والإرسال ينتظر فتح مفتاح تشغيل الإرسال.'
    await refreshOutbox()
  } catch { msg.value = 'لم يتم الاعتماد.' }
  finally { busy.value = 0 }
}
const yn = (v: any) => v ? '✅' : '—'
</script>
<template>
  <div>
    <h1>إيميل المكتب — الأوتوميشن</h1>
    <div class="card" style="margin:10px 0" data-testid="mail-status">
      <div>الصندوق: <b dir="ltr">{{ st?.account }}</b></div>
      <div>صندوق الاستقبال: <b dir="ltr">{{ st?.intake_account }}</b>
        <span class="sub">· مصدر الاستقبال: {{ st?.mail_source === 'imap' ? 'IMAP (نسخة محوّلة من إيميل المكتب)' : st?.mail_source === 'gmail' ? 'Gmail مباشر' : 'غير مهيأ بعد' }}</span>
      </div>
      <div class="sub">
        إعداد صندوق الاستقبال IMAP {{ yn(st?.intake_imap_configured) }} · إعداد Google {{ yn(st?.oauth_configured) }} · موافقة قراءة {{ yn(st?.read_grant) }} ·
        موافقة إرسال {{ yn(st?.send_grant) }} · قراءة شغالة {{ yn(st?.read_enabled) }} ·
        حفظ تلقائي {{ yn(st?.file_enabled) }} · إرسال شغال {{ yn(st?.send_enabled) }} ·
        تخزين خاص {{ yn(st?.private_storage) }}
      </div>
      <div style="display:flex;gap:12px;flex-wrap:wrap;margin-top:8px">
        <a href="/api/office-mail/oauth/start">ربط موافقة القراءة</a>
        <a href="/api/office-mail/oauth/start?purpose=send">ربط موافقة الإرسال</a>
      </div>
    </div>

    <h2>مراجعة المرفقات ({{ data?.count || 0 }})</h2>
    <p class="sub">كل ما يصل إيميل المكتب يُحمَّل تلقائيًا؛ المؤكد يذهب ملف الموظف، وغير المؤكد يقف هنا لقرار المكتب. التذاكر مركونة وتقف هنا. لا حذف نهائي.</p>
    <p v-if="msg" style="color:#b00">{{ msg }}</p>
    <p v-if="!data?.items?.length">لا شيء بانتظار المراجعة.</p>
    <div v-for="a in data?.items || []" :key="a.id" class="card" style="margin:10px 0" data-testid="review-row">
      <b>{{ a.original_name }}</b>
      <span class="sub" dir="ltr"> · {{ a.kind }} · {{ a.review_reason || '' }}</span>
      <div class="sub">{{ a.subject }} — <span dir="ltr">{{ a.from_email }}</span></div>
      <div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:8px;align-items:center">
        <a :href="`/api/office-mail/review/${a.id}`" target="_blank" rel="noopener">معاينة المرفق</a>
        <input v-model="fileNo[a.id]" inputmode="numeric" placeholder="رقم ملف الموظف" style="padding:6px;width:150px">
        <button :disabled="busy === a.id" @click="resolve(a.id, 'document')">حفظ كمستند</button>
        <button :disabled="busy === a.id" @click="resolve(a.id, 'hr_document')">مستند مكتب عام</button>
        <button :disabled="busy === a.id" @click="resolve(a.id, 'ignore')">تجاهل</button>
      </div>
    </div>

    <h2>الصادر باعتماد + سجل الإرسال</h2>
    <p class="sub">لا يُرسل شيء إلا بعد اعتماد باسم شخص، وبمفتاح تشغيل الإرسال. كل محاولة مسجلة هنا.</p>
    <div class="card" style="margin:10px 0;display:grid;gap:8px">
      <input v-model="draft.to_email" dir="ltr" placeholder="to@example.com" style="padding:6px">
      <input v-model="draft.subject" placeholder="العنوان" style="padding:6px">
      <textarea v-model="draft.body" rows="4" placeholder="نص الرسالة" style="padding:6px" />
      <button @click="prepare">تجهيز بانتظار الاعتماد</button>
    </div>
    <div v-for="o in outbox?.items || []" :key="o.id" class="card" style="margin:10px 0" data-testid="outbox-row">
      <b dir="ltr">{{ o.to_email }}</b> — {{ o.subject }}
      <span class="sub" dir="ltr"> · {{ o.status }}</span>
      <div class="sub" dir="ltr">
        prepared_by={{ o.prepared_by }} approved_by={{ o.approved_by || '—' }}
        approved_at={{ o.approved_at || '—' }} sent_at={{ o.sent_at || '—' }}
        gmail={{ o.gmail_message_id || '—' }}<span v-if="o.last_error"> error={{ o.last_error }}</span>
      </div>
      <button v-if="o.status === 'pending_approval' || o.status === 'failed'" :disabled="busy === o.id" @click="approve(o.id)">اعتماد وإرسال</button>
    </div>
  </div>
</template>
