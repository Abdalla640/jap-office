<script setup lang="ts">
// Directly-openable branded employee sheet (user, Dec 9 2026): /ar/employees/sheet?f=FILE_NO
// renders the same print HTML in the tab so it can be verified headlessly and saved as PDF.
definePageMeta({ layout: 'blank' })
const route = useRoute()
const { locale, t } = useI18n()
const f = String(route.query.f || '')
const { data } = await useFetch<any>(`/api/employees/${f}`, { headers: useRequestHeaders(['cookie']) })
onMounted(() => {
  const d = data.value as any; if (!d) return
  const hasPhoto = (d.documents || []).some((x: any) => x.kind === 'photo')
  const html = buildEmpSheetHtml(d, locale.value === 'ar', t, f, hasPhoto)
  document.open(); document.write(html); document.close()
  if (route.query.print === '1') setTimeout(() => { try { window.print() } catch {} }, 500)
})
</script>
<template><div /></template>
