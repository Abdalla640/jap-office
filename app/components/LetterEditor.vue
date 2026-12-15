<!-- TipTap (ProseMirror) editor placed INSIDE the A4 letter. The office edits the page itself; the HTML is saved with the letter. -->
<script setup lang="ts">
import { Editor, EditorContent } from '@tiptap/vue-3'
import { formCss } from '../../shared/forms'
import { letterExtensions, LETTER_PARSE_OPTIONS } from './letterEditorExtensions'
import { compactBlockWhitespace, letterSpaceCss } from '../../shared/letterSpaces'
const { t } = useI18n()
const props = defineProps<{ modelValue: string, dir: 'rtl' | 'ltr', disabled?: boolean }>()
const emit = defineEmits<{ (e: 'update:modelValue', v: string): void, (e: 'update:dir', v: 'rtl' | 'ltr'): void }>()
const formStyle = formCss('.ed .tiptap')
const mounted = ref(false); onMounted(() => { init(); mounted.value = true })
const tick = ref(0)
const editor = shallowRef<Editor | null>(null)
let ext = false
function init() { editor.value = new Editor({
  extensions: letterExtensions(),
  content: compactBlockWhitespace(props.modelValue || '<p></p>'),
  parseOptions: LETTER_PARSE_OPTIONS,
  editorProps: { transformPastedHTML: (html: string) => compactBlockWhitespace(html) },
  editable: !props.disabled,
  onUpdate: ({ editor: ed }) => { if (!ext) emit('update:modelValue', ed.getHTML()) },
  onTransaction: () => { tick.value++ }
}) }
watch(() => props.modelValue, (v) => { const ed = editor.value; if (ed && v !== ed.getHTML()) { ext = true; ed.commands.setContent(compactBlockWhitespace(v || '<p></p>'), { emitUpdate: false, parseOptions: LETTER_PARSE_OPTIONS }); ext = false } })
watch(() => props.disabled, d => editor.value?.setEditable(!d))
onBeforeUnmount(() => editor.value?.destroy())
const FONTS = ['Times New Roman', 'Arial', 'Tahoma', 'Segoe UI', 'Traditional Arabic', 'Courier New', 'Noto Naskh Arabic', 'Noto Sans Arabic', 'Noto Kufi Arabic', 'Noto Nastaliq Urdu']
const SIZES = ['12px', '13px', '14px', '15px', '16px', '18px', '20px', '24px']
// Stamp size/position per letter (user: editable on every letter). Stored as an inline style on the stamp image, saved with the letter.
function stampAdj(dw: number, dx: number, dy: number, reset = false) {
  const ed = editor.value; if (!ed) return
  let pos = -1; let attrs: any = null; let inForm = false
  ed.state.doc.descendants((n, p) => { if (pos < 0 && n.type.name === 'image' && /\bstamp\b/.test(n.attrs.class || '')) { pos = p; attrs = n.attrs; inForm = /fsig/.test(ed.state.doc.resolve(p).parent.attrs.class || '') } })
  if (pos < 0) return
  const st = String(attrs.style || ''); const w0 = parseFloat(/width:\s*([\d.]+)mm/.exec(st)?.[1] || '') || (inForm ? 40 : 37.6)
  const m = /translate\(\s*(-?[\d.]+)mm,\s*(-?[\d.]+)mm\s*\)/.exec(st); const x0 = m ? parseFloat(m[1]!) : 0; const y0 = m ? parseFloat(m[2]!) : 0
  const style = reset ? null : `width:${Math.max(10, Math.min(90, +(w0 + dw).toFixed(1)))}mm;transform:translate(${+(x0 + dx).toFixed(1)}mm,${+(y0 + dy).toFixed(1)}mm)`
  ed.view.dispatch(ed.state.tr.setNodeMarkup(pos, undefined, { ...attrs, style }))
}
const c = () => editor.value!.chain().focus()
const on = (n: string, a?: any) => { void tick.value; return !!editor.value?.isActive(n, a) }
const setDirP = (d: 'rtl' | 'ltr') => { c().updateAttributes('paragraph', { dir: d }).run(); emit('update:dir', d) }
const para = (attrs: Record<string, string | null>) => c().updateAttributes('paragraph', attrs).run()
const indentBy = (d: number) => {
  const cur = parseFloat(editor.value?.getAttributes('paragraph').marginInlineStart || '') || 0
  const v = Math.max(0, Math.min(60, cur + d))
  para({ marginInlineStart: v ? v + 'mm' : null })
}
const firstLine = () => para({ textIndent: editor.value?.getAttributes('paragraph').textIndent ? null : '10mm' })
const clearFmt = () => { c().unsetAllMarks().run(); para({ lineHeight: null, marginTop: null, marginBottom: null, marginInlineStart: null, textIndent: null }) }
const words = computed(() => { void tick.value; const tx = editor.value?.getText() || ''; return tx.trim() ? tx.trim().split(/\s+/).length : 0 })
</script>
<template>
  <div class="ed" :dir="dir"><component :is="'style'">{{ formStyle }}</component><component :is="'style'">{{ letterSpaceCss('.ed .tiptap') }}</component>
    <Teleport v-if="mounted && editor && !disabled" to="#tb-slot"><div class="tbar" data-testid="toolbar" :data-tick="tick">
      <select data-testid="tb-font" :title="t('ed.font')" @change="(e: any) => e.target.value ? c().setFontFamily(e.target.value).run() : c().unsetFontFamily().run()"><option value="">{{ t('ed.font') }}</option><option v-for="f in FONTS" :key="f" :value="f">{{ f }}</option></select>
      <select data-testid="tb-size" :title="t('ed.size')" @change="(e: any) => e.target.value ? c().setFontSize(e.target.value).run() : c().unsetFontSize().run()"><option value="">{{ t('ed.size') }}</option><option v-for="s in SIZES" :key="s" :value="s">{{ s }}</option></select>
      <span class="sep" />
      <button type="button" data-testid="tb-bold" :class="{ on: on('bold') }" :title="t('ed.bold')" @click="c().toggleBold().run()"><UIcon name="i-lucide-bold" /></button>
      <button type="button" data-testid="tb-italic" :class="{ on: on('italic') }" :title="t('ed.italic')" @click="c().toggleItalic().run()"><UIcon name="i-lucide-italic" /></button>
      <button type="button" data-testid="tb-underline" :class="{ on: on('underline') }" :title="t('ed.underline')" @click="c().toggleUnderline().run()"><UIcon name="i-lucide-underline" /></button>
      <button type="button" data-testid="tb-strike" :class="{ on: on('strike') }" :title="t('ed.strike')" @click="c().toggleStrike().run()"><UIcon name="i-lucide-strikethrough" /></button>
      <button type="button" data-testid="tb-hr" :title="t('ed.hr')" @click="c().setHorizontalRule().run()"><UIcon name="i-lucide-minus" /></button>
      <select data-testid="tb-heading" :title="t('ed.heading')" @change="(e: any) => { const v = e.target.value; v ? c().toggleHeading({ level: Number(v) as any }).run() : c().setParagraph().run(); e.target.value = '' }"><option value="">{{ t('ed.heading') }}</option><option value="1">H1</option><option value="2">H2</option><option value="3">H3</option></select>
      <input type="color" data-testid="tb-color" :title="t('ed.color')" @input="(e: any) => c().setMark('textStyle', { color: e.target.value }).run()" />
      <button type="button" data-testid="tb-color-clear" :title="t('ed.color')" @click="c().setMark('textStyle', { color: null }).run()"><UIcon name="i-lucide-eraser" /></button>
      <input type="color" data-testid="tb-highlight" :title="t('ed.highlight')" @input="(e: any) => c().setMark('textStyle', { backgroundColor: e.target.value }).run()" />
      <button type="button" data-testid="tb-highlight-clear" :title="t('ed.highlight')" @click="c().setMark('textStyle', { backgroundColor: null }).run()"><UIcon name="i-lucide-highlighter" /></button>
      <span class="sep" />
      <button type="button" data-testid="tb-left" :class="{ on: on('paragraph', { textAlign: 'left' }) }" @click="c().setTextAlign('left').run()"><UIcon name="i-lucide-align-left" /></button>
      <button type="button" data-testid="tb-center" :class="{ on: on('paragraph', { textAlign: 'center' }) }" @click="c().setTextAlign('center').run()"><UIcon name="i-lucide-align-center" /></button>
      <button type="button" data-testid="tb-right" :class="{ on: on('paragraph', { textAlign: 'right' }) }" @click="c().setTextAlign('right').run()"><UIcon name="i-lucide-align-right" /></button>
      <button type="button" data-testid="tb-justify" :class="{ on: on('paragraph', { textAlign: 'justify' }) }" @click="c().setTextAlign('justify').run()"><UIcon name="i-lucide-align-justify" /></button>
      <span class="sep" />
      <button type="button" data-testid="tb-rtl" :title="t('ed.rtl')" @click="setDirP('rtl')">RTL</button>
      <button type="button" data-testid="tb-ltr" :title="t('ed.ltr')" @click="setDirP('ltr')">LTR</button>
      <span class="sep" />
      <select data-testid="tb-line-spacing" :title="t('ed.lineSpacing')" @change="(e: any) => para({ lineHeight: e.target.value || null })"><option value="">{{ t('ed.lineSpacing') }}</option><option v-for="v in ['1','1.15','1.5','1.65','2','2.5','3']" :key="v" :value="v">{{ v }}</option></select>
      <select data-testid="tb-space-before" :title="t('ed.spaceBefore')" @change="(e: any) => para({ marginTop: e.target.value || null })"><option value="">{{ t('ed.spaceBefore') }}</option><option v-for="v in ['0mm','2mm','4mm','6mm','10mm']" :key="v" :value="v">{{ v }}</option></select>
      <select data-testid="tb-space-after" :title="t('ed.spaceAfter')" @change="(e: any) => para({ marginBottom: e.target.value || null })"><option value="">{{ t('ed.spaceAfter') }}</option><option v-for="v in ['0mm','2mm','4mm','6mm','10mm']" :key="v" :value="v">{{ v }}</option></select>
      <button type="button" data-testid="tb-indent" :title="t('ed.indent')" @click="indentBy(10)"><UIcon name="i-lucide-indent-increase" /></button>
      <button type="button" data-testid="tb-outdent" :title="t('ed.outdent')" @click="indentBy(-10)"><UIcon name="i-lucide-indent-decrease" /></button>
      <button type="button" data-testid="tb-first-line" :title="t('ed.firstLine')" @click="firstLine()"><UIcon name="i-lucide-corner-down-right" /></button>
      <button type="button" data-testid="tb-big-space" :title="t('ed.bigSpace')" @click="c().insertContent('     ').run()"><UIcon name="i-lucide-space" /></button>
      <button type="button" data-testid="tb-blank-line" :title="t('ed.blankLine')" @click="c().insertContent('<p></p>').run()"><UIcon name="i-lucide-corner-down-left" /></button>
      <button type="button" data-testid="tb-clear" :title="t('ed.clear')" @click="clearFmt()"><UIcon name="i-lucide-remove-formatting" /></button>
      <span data-testid="tb-words" :title="t('ed.words')">{{ words }} {{ t('ed.words') }}</span>
      <span class="sep" />
      <button type="button" data-testid="tb-ul" :class="{ on: on('bulletList') }" @click="c().toggleBulletList().run()"><UIcon name="i-lucide-list" /></button>
      <button type="button" data-testid="tb-ol" :class="{ on: on('orderedList') }" @click="c().toggleOrderedList().run()"><UIcon name="i-lucide-list-ordered" /></button>
      <button type="button" data-testid="tb-table" :title="t('ed.table')" @click="c().insertTable({ rows: 3, cols: 3, withHeaderRow: false }).run()"><UIcon name="i-lucide-table" /></button>
      <button type="button" :disabled="!on('table')" :title="t('ed.addCol')" @click="c().addColumnAfter().run()"><UIcon name="i-lucide-columns-3" /></button>
      <button type="button" :disabled="!on('table')" :title="t('ed.addRow')" @click="c().addRowAfter().run()"><UIcon name="i-lucide-rows-3" /></button>
      <button type="button" :disabled="!on('table')" :title="t('ed.delCol')" data-testid="ed-del-col" @click="c().deleteColumn().run()"><UIcon name="i-lucide-columns-2" /></button>
      <button type="button" :disabled="!on('table')" :title="t('ed.delRow')" data-testid="ed-del-row" @click="c().deleteRow().run()"><UIcon name="i-lucide-rows-2" /></button>
      <button type="button" :disabled="!on('table')" :title="t('ed.delTable')" @click="c().deleteTable().run()"><UIcon name="i-lucide-trash-2" /></button>
      <span class="sep" />
      <span class="stg" :title="t('ed.stamp')"><UIcon name="i-lucide-stamp" class="ic" />
        <button type="button" data-testid="st-smaller" @click="stampAdj(-2, 0, 0)">−</button><button type="button" data-testid="st-bigger" @click="stampAdj(2, 0, 0)">+</button>
        <button type="button" data-testid="st-left" @click="stampAdj(0, -1, 0)">←</button><button type="button" data-testid="st-right" @click="stampAdj(0, 1, 0)">→</button>
        <button type="button" data-testid="st-up" @click="stampAdj(0, 0, -1)">↑</button><button type="button" data-testid="st-down" @click="stampAdj(0, 0, 1)">↓</button>
        <button type="button" data-testid="st-reset" @click="stampAdj(0, 0, 0, true)">⟲</button></span>
      <span class="sep" />
      <button type="button" data-testid="tb-undo" :title="t('ed.undo')" @click="c().undo().run()"><UIcon name="i-lucide-undo-2" /></button>
      <button type="button" data-testid="tb-redo" :title="t('ed.redo')" @click="c().redo().run()"><UIcon name="i-lucide-redo-2" /></button>
    </div></Teleport>
    <EditorContent v-if="editor" :editor="editor" data-testid="editor" />
  </div>
</template>
