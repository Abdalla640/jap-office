// User-editable tables (his Dec 9 request): show/hide columns, reorder, resize widths, persisted per user
// in user_table_prefs. Used by the employees list first; generalizes to any table page.
export interface TableCol { key: string; label: string }
export interface TablePrefs { order?: string[]; hidden?: string[]; widths?: Record<string, number> }

export function useTablePrefs(key: string, cols: TableCol[]) {
  const prefs = ref<TablePrefs>({})
  const ordered = computed(() => {
    const want = prefs.value.order?.length ? prefs.value.order : []
    const known = want.filter(k => cols.some(c => c.key === k))
    const missing = cols.map(c => c.key).filter(k => !known.includes(k))
    return [...known, ...missing]
  })
  const visibleCols = computed(() => ordered.value.filter(k => !(prefs.value.hidden || []).includes(k)))
  const hasCustom = computed(() => !!(prefs.value.order?.length || prefs.value.hidden?.length || Object.keys(prefs.value.widths || {}).length))
  async function load() { try { const all = await $fetch<Record<string, TablePrefs>>('/api/table-prefs'); if (all?.[key]) prefs.value = all[key] } catch {} }
  let tm: ReturnType<typeof setTimeout> | undefined
  function save() { clearTimeout(tm); tm = setTimeout(() => { $fetch('/api/table-prefs', { method: 'PUT', body: { key, prefs: prefs.value } }).catch(() => {}) }, 400) }
  function toggle(k: string) { const h = new Set(prefs.value.hidden || []); if (h.has(k)) h.delete(k); else h.add(k); prefs.value = { ...prefs.value, hidden: [...h] }; save() }
  function move(k: string, d: -1 | 1) { const o = [...ordered.value]; const i = o.indexOf(k); const j = i + d; if (j < 0 || j >= o.length) return; const t = o[i]; o[i] = o[j]; o[j] = t; prefs.value = { ...prefs.value, order: o }; save() }
  function setWidth(k: string, w: number) { prefs.value = { ...prefs.value, widths: { ...(prefs.value.widths || {}), [k]: Math.round(w) } }; save() }
  function reset() { prefs.value = {}; save() }
  const widthOf = (k: string) => prefs.value.widths?.[k]
  return { prefs, ordered, visibleCols, hasCustom, load, toggle, move, setWidth, reset, widthOf }
}
