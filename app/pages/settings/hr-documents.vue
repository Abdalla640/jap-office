<script setup lang="ts">
const { locale } = useI18n(); const ar = computed(() => locale.value === 'ar')
const { data } = await useFetch<any>('/api/hr-documents', { headers: useRequestHeaders(['cookie']) })
const openId = ref<number | null>(null)
const doc = ref<any>(null)
async function openDoc(id: number) {
  if (openId.value === id) { openId.value = null; return }
  openId.value = id
  doc.value = (await $fetch<any>(`/api/hr-documents/${id}`)).doc
}
const fmt = (d: string) => d ? new Date(d).toLocaleString('en-GB', { timeZone: 'Asia/Dubai' }) : ''
</script>
<template>
  <div><div class="top"><div><h1><UIcon name="i-lucide-mail-x" class="ic" />{{ ar ? 'مستندات الموارد البشرية' : 'HR documents' }}</h1><div class="sub">{{ ar ? 'البريد الذي كان سيُرسل إلى المكتب يُحفظ هنا بدلًا من إرساله (الإرسال متوقف حاليًا).' : 'Office-bound emails are filed here instead of being sent (sending is currently disabled).' }}</div></div></div>
    <div class="card" style="padding:0"><div class="tw"><table>
      <tr><th>{{ ar ? 'التاريخ' : 'Date' }}</th><th>{{ ar ? 'النوع' : 'Kind' }}</th><th>{{ ar ? 'إلى' : 'To' }}</th><th>{{ ar ? 'الموضوع' : 'Subject' }}</th><th>{{ ar ? 'مرفق' : 'Attachment' }}</th></tr>
      <template v-for="r in data?.rows || []" :key="r.id">
        <tr data-testid="hr-row" style="cursor:pointer" @click="openDoc(r.id)"><td dir="ltr">{{ fmt(r.created_at) }}</td><td><span class="tag t-warn">{{ r.kind }}</span></td><td dir="ltr">{{ r.to_email }}</td><td>{{ r.subject }}</td><td>{{ r.attachment_name || '—' }}</td></tr>
        <tr v-if="openId === r.id && doc"><td colspan="5" style="background:var(--bg);white-space:pre-wrap;text-align:start">{{ doc.body }}<div v-if="doc.attachment_name" style="margin-top:10px"><a class="btn" :href="'/api/hr-documents/' + doc.id + '?dl=1'">{{ ar ? 'تحميل المرفق' : 'Download attachment' }} ({{ doc.attachment_name }})</a></div></td></tr>
      </template>
      <tr v-if="!data?.rows?.length"><td colspan="5"><div class="empty"><div class="eic">📭</div><b>{{ ar ? 'لا مستندات بعد' : 'No documents yet' }}</b></div></td></tr>
    </table></div></div>
  </div>
</template>
