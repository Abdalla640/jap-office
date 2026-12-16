// Manager signature on the stamp (Abdullah, 2026-12-16): the approved black
// crop, fully transparent around the ink, is placed over the stamp only after
// the executive manager approves. It is a render-time overlay: body_html in
// the database never contains it, so drafts, copies and templates stay
// unsigned, and the server only hands the image out for manager-approved
// letters (see server/utils/managerSignature.ts).
export function withManagerSignature(html: string, src?: string | null): string {
  if (!src || !html || html.includes('mgrsig')) return html
  let placed = 0
  const out = html.replace(/<img\b[^>]*>/gi, (tag) => {
    const cls = (/class\s*=\s*"([^"]*)"/i.exec(tag) || /class\s*=\s*'([^']*)'/i.exec(tag))?.[1] || ''
    const isStamp = /\bstamp\b/.test(cls)
    const isSgst = /\bsgst\b/.test(cls)
    if (!isStamp && !isSgst) return tag
    placed++
    // Follow a stamp the office resized/moved in the editor (inline style):
    // same translate, a little larger than the stamp's inner circle (67% of the stamp),
    // nudged up/right so it spills just slightly out of the inner circle.
    const style = (/style\s*=\s*"([^"]*)"/i.exec(tag) || /style\s*=\s*'([^']*)'/i.exec(tag))?.[1] || ''
    const w = parseFloat(/width:\s*([\d.]+)mm/.exec(style)?.[1] || '')
    const tr = /transform:\s*(translate\([^)]*\))/.exec(style)?.[1]
    const inline = isStamp && (w || tr)
      ? ` style="${w ? `width:${+(w * 0.667).toFixed(1)}mm;left:calc(50% - ${+(w * 0.32).toFixed(1)}mm);` : ''}${tr ? `transform:${tr}` : ''}"`
      : ''
    return `${tag}<img class="mgrsig${isSgst ? ' mgrsig-sgst' : ''}" src="${src}" alt="" data-testid="manager-signature"${inline}>`
  })
  if (placed) return out
  // Leave form: no stamp, the manager signs on the Signature line.
  if (/Signature:\s*_/.test(out)) {
    return out.replace(/(Signature:)/, `$1<img class="mgrsig-line" src="${src}" alt="" data-testid="manager-signature">`)
  }
  // Any other approved letter without a stamp still carries the signature.
  return `${out}<p class="mgrsigblock"><img class="mgrsig-alone" src="${src}" alt="" data-testid="manager-signature"></p>`
}

// Signature over the stamp (Abdullah): stamp 30mm, inner circle ~18mm, so
// the 936x758 crop is 20mm wide (16.2mm tall) — a little larger than the
// inner circle so it spills slightly out of it, nudged 0.4mm right and
// 1.5mm up from the stamp centre. Abdullah 2026-12-16: 14mm too small,
// 15mm, 16.5mm, 17.5mm, then bigger so it exits the inner circle a bit.
// Context tops mirror the stamp rules (p.sig / p.sig[dir=rtl] / p.fsig /
// p.sigd): stamp top + 15mm - 8.1mm - 1.5mm nudge.
export function signatureCss(pre: string): string {
  return `${pre} img.mgrsig{position:absolute;width:24.5mm;left:calc(50% - 11.8mm);top:-1.9mm;z-index:2;pointer-events:none}`
    + `${pre} p.sig[dir=rtl] img.mgrsig{top:1mm}`
    + `${pre} p.fsig img.mgrsig,${pre} p.sigd img.mgrsig{top:3.6mm}`
    + `${pre} table.sgt td{position:relative}${pre} img.mgrsig-sgst{width:12mm;left:calc(50% - 5.75mm);top:14mm}`
    + `${pre} p.lv:has(>img.mgrsig-line){position:relative}${pre} img.mgrsig-line{position:absolute;width:34mm;left:15mm;top:-14mm;z-index:2;pointer-events:none}`
    + `${pre} p.mgrsigblock{position:relative;height:0;margin:0}${pre} img.mgrsig-alone{position:absolute;width:34mm;left:0;top:-26mm;z-index:2;pointer-events:none}`
}
