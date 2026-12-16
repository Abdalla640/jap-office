<script setup lang="ts">const{data}=await useFetch<any>('/api/reports/monthly',{headers:useRequestHeaders(['cookie'])});const parse=(s:any)=>typeof s==='string'?JSON.parse(s):s</script>
<template><div><div class="top"><h1>التقارير الشهرية</h1><button class="btn" onclick="window.print()">طباعة / حفظ PDF</button></div>
<div v-for="r in data" :key="r.month" class="card" style="margin-bottom:12px"><h3>{{r.month}}</h3><pre dir="ltr">{{JSON.stringify(parse(r.summary),null,2)}}</pre></div>
<div v-if="!data?.length" class="card">لا توجد تقارير بعد — تُنشأ تلقائيًا كل شهر.</div></div></template>
