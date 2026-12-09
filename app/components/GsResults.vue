<script setup lang="ts">
const props = defineProps<{ groups: any[], idx: number, loading: boolean, empty: boolean }>()
const emit = defineEmits(['pick'])
const { t } = useI18n()
const start = (g: any) => props.groups.slice(0, props.groups.indexOf(g)).reduce((a, gg) => a + gg.rows.length, 0)
</script>
<template>
  <div class="gsres">
    <div v-if="loading" class="gsnone" data-testid="gs-loading">{{ t('gs.loading') }}</div>
    <template v-for="g in groups" :key="g.key">
      <div class="gsh">{{ t('gs.' + g.key) }}</div>
      <div v-for="(r, ri) in g.rows" :key="g.key + ri" class="gsrow" :class="{ on: idx === start(g) + ri }" data-testid="gs-row" @click="emit('pick', r)">
        <UIcon :name="'i-lucide-' + r.icon" class="ic" />
        <div class="gsm"><div>{{ r.main }}</div><span>{{ r.sub }}</span></div>
      </div>
    </template>
    <div v-if="empty && !loading" class="gsnone" data-testid="gs-none">{{ t('gs.none') }}</div>
  </div>
</template>
