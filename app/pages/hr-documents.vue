<script setup lang="ts">
// Moved into Settings (his request, Dec 9): keep the old URL working.
const localePath = useLocalePath()
await navigateTo(localePath('/settings/hr-documents'), { replace: true })
</script>
<template><div /></template>
