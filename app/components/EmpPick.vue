<script setup lang="ts">
const props = defineProps<{ modelValue: string, testid?: string }>()
const emit = defineEmits<{ 'update:modelValue': [string] }>()
const { locale } = useI18n()
const q = ref(props.modelValue || ''); const hits = ref<any[]>([]); let tm: any; let skip = false
watch(() => props.modelValue, v => { if (v !== q.value) { skip = true; q.value = v } })
watch(q, v => { emit('update:modelValue', v); if (skip) { skip = false; return } clearTimeout(tm); tm = setTimeout(async () => { hits.value = v.length ? await $fetch<any[]>('/api/employees/pick', { query: { q: v } }) : [] }, 250) })
function pick(h: any) { skip = true; const s = `${h.file_no} - ${locale.value === 'ar' && h.name_ar ? h.name_ar : h.name_en}`; q.value = s; emit('update:modelValue', s); hits.value = [] }
</script>
<template>
  <span style="position:relative;display:block"><input v-model="q" :data-testid="testid" autocomplete="off">
    <span v-if="hits.length" class="pick"><span v-for="h in hits" :key="h.file_no" class="opt" :data-testid="(testid || 'x-emp') + '-opt'" @click="pick(h)">{{ h.file_no }} - {{ locale === 'ar' && h.name_ar ? h.name_ar : h.name_en }}</span></span></span>
</template>
