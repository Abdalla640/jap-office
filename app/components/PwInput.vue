<script setup lang="ts">
defineOptions({ inheritAttrs: false })
const model = defineModel<string>({ default: '' })
const show = ref(false)
</script>
<template>
  <div>
    <input v-bind="$attrs" v-model="model" :type="show ? 'text' : 'password'" dir="ltr">
    <button type="button" tabindex="-1" class="pwt" @click="show = !show"><UIcon :name="show ? 'i-lucide-eye-off' : 'i-lucide-eye'" class="ic" /></button>
  </div>
</template>
<style scoped>
.pwt{width:auto !important;min-width:0;background:none;border:0;cursor:pointer;color:#7A7566;padding:4px 6px;margin-top:2px;display:inline-flex;align-items:center;font-size:16px}
</style>
