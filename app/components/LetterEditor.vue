<!-- TipTap (ProseMirror) editor placed INSIDE the A4 letter. The office edits the page itself; the HTML is saved with the letter. -->
<script setup lang="ts">
import { Editor, EditorContent } from '@tiptap/vue-3'
import StarterKit from '@tiptap/starter-kit'
import TextAlign from '@tiptap/extension-text-align'
import { Table, TableRow, TableHeader, TableCell } from '@tiptap/extension-table'
import { TextStyle, FontFamily, FontSize } from '@tiptap/extension-text-style'
import { Paragraph } from '@tiptap/extension-paragraph'
import Image from '@tiptap/extension-image'
import { Extension } from '@tiptap/core'
import { Plugin } from '@tiptap/pm/state'
import { formCss } from '../../shared/forms'
const { t } = useI18n()
const props = defineProps<{ modelValue: string, dir: 'rtl' | 'ltr', disabled?: boolean }>()
const emit = defineEmits<{ (e: 'update:modelValue', v: string): void, (e: 'update:dir', v: 'rtl' | 'ltr'): void }>()
const dirAttr = { default: null, parseHTML: (el: HTMLElement) => el.getAttribute('dir'), renderHTML: (a: any) => (a.dir ? { dir: a.dir } : {}) }
const clsAttr = { default: null, parseHTML: (el: HTMLElement) => el.getAttribute('class'), renderHTML: (a: any) => (a.class ? { class: a.class } : {}) }
const P = Paragraph.extend({ addAttributes() { return { ...this.parent?.(), dir: dirAttr, class: clsAttr } } })
const styleAttr = { default: null, parseHTML: (el: HTMLElement) => el.getAttribute('style'), renderHTML: (a: any) => (a.style ? { style: a.style } : {}) }
const Img = Image.extend({ addAttributes() { return { ...this.parent?.(), class: clsAttr, style: styleAttr } } }).configure({ inline: true })
// Column widths the user drags in the editor (his Dec 9 ask: any table in any letter resizable). colwidth alone is ProseMirror-internal; also emit it as style width so the saved letter page and PDF keep the widths.
const cwAttr = { default: null,
  parseHTML: (el: HTMLElement) => { const cw = el.getAttribute('colwidth'); if (cw) return cw.split(',').map((w: string) => parseInt(w, 10)); const m = /^([\d.]+)px$/.exec((el.style?.width || '').trim()); return m ? [parseInt(m[1]!, 10)] : null },
  renderHTML: (a: any) => (a.colwidth ? { colwidth: a.colwidth.join(','), style: `width:${a.colwidth[0]}px` } : {}) }
const TC = TableCell.extend({ addAttributes() { return { ...this.parent?.(), colwidth: cwAttr, dir: dirAttr, class: clsAttr } } })
const TH = TableHeader.extend({ addAttributes() { return { ...this.parent?.(), colwidth: cwAttr, class: clsAttr } } })
const TR = TableRow.extend({ addAttributes() { return { ...this.parent?.(), class: clsAttr } } })
const TS = TextStyle.extend({ addAttributes() { return { ...this.parent?.(), class: clsAttr } } })
const formStyle = formCss('.ed .tiptap')
const TB = Table.extend({ addAttributes() { return { ...this.parent?.(), class: { default: null, parseHTML: (el: HTMLElement) => el.getAttribute('class'), renderHTML: (a: any) => (a.class ? { class: a.class } : {}) } } } })
// The stamp can be moved and resized, never deleted by accident (user decision).
const countStamps = (doc: any) => { let n = 0; doc.descendants((x: any) => { if (x.type.name === 'image' && /\bstamp\b/.test(x.attrs.class || '')) n++ }); return n }
const KeepStamp = Extension.create({ name: 'keepStamp', addProseMirrorPlugins() { return [new Plugin({ filterTransaction: (tr, state) => !tr.docChanged || countStamps(tr.doc) >= countStamps(state.doc) })] } })
const mounted = ref(false); onMounted(() => { init(); mounted.value = true })
const tick = ref(0)
const editor = shallowRef<Editor | null>(null)
let ext = false
function init() { editor.value = new Editor({
  extensions: [KeepStamp, StarterKit.configure({ paragraph: false }), P, Img, TS, FontFamily, FontSize, TextAlign.configure({ types: ['heading', 'paragraph'] }), TB.configure({ resizable: true }), TR, TH, TC],
  content: props.modelValue || '<p></p>', editable: !props.disabled,
  onUpdate: ({ editor: ed }) => { if (!ext) emit('update:modelValue', ed.getHTML()) },
  onTransaction: () => { tick.value++ }
}) }
watch(() => props.modelValue, (v) => { const ed = editor.value; if (ed && v !== ed.getHTML()) { ext = true; ed.commands.setContent(v || '<p></p>'); ext = false } })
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
</script>
<template>
  <div class="ed" :dir="dir"><component :is="'style'">{{ formStyle }}</component>
    <Teleport v-if="mounted && editor && !disabled" to="#tb-slot"><div class="tbar" data-testid="toolbar" :data-tick="tick">
      <select data-testid="tb-font" :title="t('ed.font')" @change="(e: any) => e.target.value ? c().setFontFamily(e.target.value).run() : c().unsetFontFamily().run()"><option value="">{{ t('ed.font') }}</option><option v-for="f in FONTS" :key="f" :value="f">{{ f }}</option></select>
      <select data-testid="tb-size" :title="t('ed.size')" @change="(e: any) => e.target.value ? c().setFontSize(e.target.value).run() : c().unsetFontSize().run()"><option value="">{{ t('ed.size') }}</option><option v-for="s in SIZES" :key="s" :value="s">{{ s }}</option></select>
      <span class="sep" />
      <button type="button" data-testid="tb-bold" :class="{ on: on('bold') }" :title="t('ed.bold')" @click="c().toggleBold().run()"><UIcon name="i-lucide-bold" /></button>
      <button type="button" data-testid="tb-italic" :class="{ on: on('italic') }" :title="t('ed.italic')" @click="c().toggleItalic().run()"><UIcon name="i-lucide-italic" /></button>
      <button type="button" data-testid="tb-underline" :class="{ on: on('underline') }" :title="t('ed.underline')" @click="c().toggleUnderline().run()"><UIcon name="i-lucide-underline" /></button>
      <span class="sep" />
      <button type="button" data-testid="tb-left" :class="{ on: on('paragraph', { textAlign: 'left' }) }" @click="c().setTextAlign('left').run()"><UIcon name="i-lucide-align-left" /></button>
      <button type="button" data-testid="tb-center" :class="{ on: on('paragraph', { textAlign: 'center' }) }" @click="c().setTextAlign('center').run()"><UIcon name="i-lucide-align-center" /></button>
      <button type="button" data-testid="tb-right" :class="{ on: on('paragraph', { textAlign: 'right' }) }" @click="c().setTextAlign('right').run()"><UIcon name="i-lucide-align-right" /></button>
      <button type="button" data-testid="tb-justify" :class="{ on: on('paragraph', { textAlign: 'justify' }) }" @click="c().setTextAlign('justify').run()"><UIcon name="i-lucide-align-justify" /></button>
      <span class="sep" />
      <button type="button" data-testid="tb-rtl" :title="t('ed.rtl')" @click="setDirP('rtl')">RTL</button>
      <button type="button" data-testid="tb-ltr" :title="t('ed.ltr')" @click="setDirP('ltr')">LTR</button>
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
