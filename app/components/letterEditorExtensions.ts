// Proposed editor extensions (repo home: app/components/letterEditorExtensions.ts).
// Same Tiptap already in the site — no TinyMCE/CKEditor, no new dependency.
// (Tested as the identical .mjs twin in tests/tiptap-roundtrip.mjs.)
import StarterKit from '@tiptap/starter-kit'
import TextAlign from '@tiptap/extension-text-align'
import { Table, TableRow, TableHeader, TableCell } from '@tiptap/extension-table'
import { TextStyle, FontFamily, FontSize } from '@tiptap/extension-text-style'
import { Paragraph } from '@tiptap/extension-paragraph'
import Image from '@tiptap/extension-image'
import { Extension } from '@tiptap/core'
import { Plugin } from '@tiptap/pm/state'

// THE space fix, part 1: parse HTML keeping every space/tab exactly as typed.
// (Part 2 is letterSpaceCss() in the editor page + PDF; part 3 is
// compactBlockWhitespace() before content enters the editor.)
export const LETTER_PARSE_OPTIONS = { preserveWhitespace: 'full' }

const dirAttr = { default: null, parseHTML: (el: HTMLElement) => el.getAttribute('dir'), renderHTML: (a: any) => (a.dir ? { dir: a.dir } : {}) }
const clsAttr = { default: null, parseHTML: (el: HTMLElement) => el.getAttribute('class'), renderHTML: (a: any) => (a.class ? { class: a.class } : {}) }
const styleAttr = { default: null, parseHTML: (el: HTMLElement) => el.getAttribute('style'), renderHTML: (a: any) => (a.style ? { style: a.style } : {}) }
// Word-like paragraph spacing, stored as inline style so the saved letter + PDF keep it.
const cssAttr = (prop: string) => ({
  default: null,
  parseHTML: (el: HTMLElement) => el.style?.[prop] || null,
  renderHTML: (a: any) => (a[prop] ? { style: `${prop.replace(/[A-Z]/g, c => '-' + c.toLowerCase())}:${a[prop]}` } : {}),
})
const P = Paragraph.extend({
  addAttributes() {
    return {
      ...this.parent?.(), dir: dirAttr, class: clsAttr,
      lineHeight: cssAttr('lineHeight'), marginTop: cssAttr('marginTop'), marginBottom: cssAttr('marginBottom'),
      marginInlineStart: cssAttr('marginInlineStart'), textIndent: cssAttr('textIndent'),
    }
  },
})
const Img = Image.extend({ addAttributes() { return { ...this.parent?.(), class: clsAttr, style: styleAttr } } }).configure({ inline: true })
const cwAttr = {
  default: null,
  parseHTML: (el: HTMLElement) => {
    const cw = el.getAttribute('colwidth')
    if (cw) return cw.split(',').map(w => parseInt(w, 10))
    const m = /^([\d.]+)px$/.exec((el.style?.width || '').trim())
    return m ? [parseInt(m[1], 10)] : null
  },
  renderHTML: (a: any) => (a.colwidth ? { colwidth: a.colwidth.join(','), style: `width:${a.colwidth[0]}px` } : {}),
}
const TC = TableCell.extend({ addAttributes() { return { ...this.parent?.(), colwidth: cwAttr, dir: dirAttr, class: clsAttr } } })
const TH = TableHeader.extend({ addAttributes() { return { ...this.parent?.(), colwidth: cwAttr, class: clsAttr } } })
const TR = TableRow.extend({ addAttributes() { return { ...this.parent?.(), class: clsAttr } } })
// Colour + highlight without new packages: extra attrs on the existing TextStyle mark.
const TS = TextStyle.extend({
  addAttributes() {
    return { ...this.parent?.(), class: clsAttr, color: cssAttr('color'), backgroundColor: cssAttr('backgroundColor') }
  },
})
const TB = Table.extend({ addAttributes() { return { ...this.parent?.(), class: clsAttr } } })
// The stamp can be moved and resized, never deleted by accident (existing user decision, kept).
const countStamps = (doc: any) => { let n = 0; doc.descendants((x: any) => { if (x.type.name === 'image' && /\bstamp\b/.test(x.attrs.class || '')) n++ }); return n }
const KeepStamp = Extension.create({
  name: 'keepStamp',
  addProseMirrorPlugins() { return [new Plugin({ filterTransaction: (tr: any, state: any) => !tr.docChanged || countStamps(tr.doc) >= countStamps(state.doc) })] },
})
// Tab types a real tab (kept literally, tab-size:4) outside tables;
// inside a table Tab keeps its Word behaviour: move to the next cell.
const TabKey = Extension.create({
  name: 'letterTab',
  addKeyboardShortcuts() {
    return {
      Tab: ({ editor }: any) => (editor.isActive('table') ? false : editor.commands.insertContent('\t')),
    }
  },
})

export function letterExtensions() {
  return [KeepStamp, TabKey, StarterKit.configure({ paragraph: false }), P, Img, TS, FontFamily, FontSize,
    TextAlign.configure({ types: ['heading', 'paragraph'] }), TB.configure({ resizable: true }), TR, TH, TC]
}
