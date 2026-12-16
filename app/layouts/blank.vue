<script setup lang="ts">
useHead({ script: [{ innerHTML: "try{if(localStorage.getItem('jap-dark')!=='0')document.documentElement.classList.add('dark')}catch(e){}" }] })
</script>
<template><slot /></template>
