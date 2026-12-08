<script setup lang="ts">
defineOptions({ inheritAttrs: false })
const model = defineModel<string>({ default: '' })
const show = ref(false)
</script>
<template>
  <div style="position:relative">
    <input v-bind="$attrs" v-model="model" :type="show ? 'text' : 'password'" dir="ltr" style="padding-inline-end:38px">
    <button type="button" tabindex="-1" aria-label="show/hide" style="position:absolute;inset-inline-end:8px;top:50%;transform:translateY(-50%);background:none;border:0;cursor:pointer;color:#7A7566;padding:2px" @click="show = !show"><UIcon :name="show ? 'i-lucide-eye-off' : 'i-lucide-eye'" class="ic" /></button>
  </div>
</template>
