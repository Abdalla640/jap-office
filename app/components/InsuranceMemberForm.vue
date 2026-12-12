<script setup lang="ts">
const mf = defineModel<Record<string, any>>({ required: true })
defineProps<{ insMsg: string }>()
const emit = defineEmits<{ save: []; cancel: [] }>()
const { t } = useI18n()
</script>
<template>
        <label>{{ t('insm.name') }}</label><input v-model="mf.name" data-testid="ins-f-name">
        <label>{{ t('insm.relation') }}</label><input v-model="mf.relation" data-testid="ins-f-relation" dir="rtl">
        <label>{{ t('insm.category') }}</label><input v-model="mf.category" data-testid="ins-f-category" dir="ltr">
        <label>{{ t('insm.band') }}</label><input v-model="mf.band" data-testid="ins-f-band" dir="ltr">
        <label>{{ t('f.gender') }}</label><select v-model="mf.gender" data-testid="ins-f-gender"><option value="">—</option><option value="m">{{ t('emp.male') }}</option><option value="f">{{ t('emp.female') }}</option></select>
        <label>{{ t('f.date_of_birth') }}</label><DatePick v-model="mf.dob" testid="ins-f-dob" />
        <label>{{ t('f.nationality') }}</label><input v-model="mf.nationality" data-testid="ins-f-nationality">
        <label>{{ t('f.passport_no') }}</label><input v-model="mf.passport" data-testid="ins-f-passport" dir="ltr">
        <label>{{ t('insm.eid') }}</label><input v-model="mf.eid" data-testid="ins-f-eid" dir="ltr">
        <label>{{ t('f.job_title') }}</label><input v-model="mf.job" data-testid="ins-f-job">
        <label>{{ t('insm.notes') }}</label><input v-model="mf.notes" data-testid="ins-f-notes">
        <div class="row" style="margin-top:8px"><button class="btn s" data-testid="ins-save" @click="emit('save')">{{ t('form.save') }}</button><button class="btn o s" data-testid="ins-cancel" @click="emit('cancel')">{{ t('form.cancel') }}</button></div>
        <div v-if="insMsg" class="err" data-testid="ins-err">{{ insMsg }}</div>
</template>
