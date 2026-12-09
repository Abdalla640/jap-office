<script setup lang="ts">
// Gear-menu control for user-editable tables: show/hide each column, move it earlier/later, reset.
const props = defineProps<{ cols: { key: string; label: string }[]; tp: ReturnType<typeof useTablePrefs> }>()
const { t } = useI18n()
const open = ref(false)
const root = ref<HTMLElement | null>(null)
onMounted(() => document.addEventListener('click', (e) => { if (open.value && root.value && !root.value.contains(e.target as Node)) open.value = false }))
const label = (k: string) => props.cols.find(c => c.key === k)?.label || k
</script>
<template>
  <div ref="root" class="tcols">
    <button class="btn o sm" data-testid="tcols-open" :aria-label="t('tbl.cols')" @click.stop="open = !open"><UIcon name="i-lucide-sliders-horizontal" class="ic" />{{ t('tbl.cols') }}</button>
    <div v-if="open" class="tcols-menu" data-testid="tcols-menu">
      <div v-for="(k, i) in tp.ordered.value" :key="k" class="tcols-row" :data-testid="'tcols-' + k">
        <input type="checkbox" :checked="!tp.prefs.value.hidden?.includes(k)" :data-testid="'tcols-ck-' + k" @change="tp.toggle(k)">
        <span class="tcols-l">{{ label(k) }}</span>
        <button class="tcols-mv" :disabled="i === 0" :aria-label="'up'" @click="tp.move(k, -1)">▲</button>
        <button class="tcols-mv" :disabled="i === tp.ordered.value.length - 1" :aria-label="'down'" @click="tp.move(k, 1)">▼</button>
      </div>
      <button v-if="tp.hasCustom.value" class="btn o sm" style="width:100%;margin-top:8px" data-testid="tcols-reset" @click="tp.reset()">{{ t('tbl.reset') }}</button>
    </div>
  </div>
</template>
<style scoped>
.tcols{position:relative;display:inline-block}
.tcols-menu{position:absolute;top:calc(100% + 6px);inset-inline-end:0;background:#fff;border:1px solid var(--line,#e5e0d0);border-radius:12px;box-shadow:0 8px 30px rgba(0,0,0,.16);padding:10px;min-width:230px;z-index:30}
.tcols-row{display:flex;align-items:center;gap:8px;padding:5px 2px;font-size:13px}
.tcols-l{flex:1}
.tcols-mv{background:#f4f1e6;border:1px solid #ddd6bd;border-radius:6px;font-size:9px;padding:2px 6px;cursor:pointer;color:#6b5a00}
.tcols-mv:disabled{opacity:.3;cursor:default}
</style>
