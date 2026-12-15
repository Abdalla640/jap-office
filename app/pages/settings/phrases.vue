<script setup lang="ts">
// Saved wording lives at /settings/templates; keep the phrases URL working instead of 404.
const localePath = useLocalePath()
await navigateTo(localePath('/settings/templates'), { redirectCode: 302 })
</script>
<template><div /></template>
