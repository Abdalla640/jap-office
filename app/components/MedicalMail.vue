<script setup lang="ts">
const props = defineProps<{ items: { id: number, received_dubai: string }[], fileNo: string }>()
const { locale } = useI18n()
const selected = ref<number | null>(null)
const ar = computed(() => locale.value === 'ar')
const url = computed(() => `/api/employees/${encodeURIComponent(props.fileNo)}/medical-mail/${selected.value}`)
</script>
<template>
  <div v-if="items.length" class="card medical-mail" data-testid="medical-mail">
    <b>{{ ar ? 'رسائل الفحص الطبي' : 'Medical emails' }}</b>
    <div v-for="item in items" :key="item.id" class="row mail-row">
      <span dir="ltr">{{ item.received_dubai }}</span><button type="button" class="btn o s" @click="selected = selected === item.id ? null : item.id">{{ selected === item.id ? (ar ? 'إغلاق' : 'Close') : (ar ? 'عرض الإيميل' : 'View email') }}</button>
    </div>
    <img v-if="selected !== null" :src="url" :alt="ar ? 'صورة بيانات إيميل الفحص الطبي' : 'Screenshot of medical email details'" class="mail-shot" data-testid="medical-mail-shot">
  </div>
</template>
<style scoped>
.mail-row{justify-content:space-between;gap:12px;margin-top:8px}.mail-shot{display:block;width:min(100%,820px);height:auto;margin-top:12px;border:1px solid var(--line);border-radius:6px}
</style>
