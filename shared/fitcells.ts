// Shrink-to-fit for table cells (his call, Dec 9: values stay on ONE line, never wrap mid-token, never stack -
// "مش عايزها تتلف"). A cell whose single-line content overflows gets its font shrunk until it fits, like Excel
// shrink-to-fit; column widths never change. Cells that legitimately hold long prose (wrap at spaces) are left
// alone: if the one-line width can't fit at the minimum scale, the cell keeps normal wrapping.
// The letter editor strips inline styles from cells, so the result is emitted as rules in a generated <style>
// tag (outside the editable markup) with structural selectors, and re-generated on every content change.
export function fitCells(root: ParentNode) {
  const doc = (root as Document).nodeType === 9 ? (root as Document) : (root as HTMLElement).ownerDocument
  let style = doc.getElementById('fitcells-css') as HTMLStyleElement | null
  if (!style) { style = doc.createElement('style'); style.id = 'fitcells-css'; doc.head.appendChild(style) }
  style.textContent = '' // clear stale shrink rules before measuring
  const MIN = 0.55 // never shrink below 55% of the cell's own font size
  const rules: string[] = []
  const scope = (el: HTMLElement) => {
    // structural selector from the nearest positioned container (paper/editor/main) down to the cell
    const parts: string[] = []
    let e: HTMLElement | null = el
    while (e && e !== doc.body) {
      if (e.classList.contains('a4') || e.classList.contains('ed') || e.tagName === 'MAIN') { parts.unshift(e.classList.contains('a4') ? '.a4' : e.classList.contains('ed') ? '.ed' : 'main'); break }
      const p: HTMLElement | null = e.parentElement
      if (!p) break
      const i = Array.from(p.children).indexOf(e) + 1
      parts.unshift(`${e.tagName.toLowerCase()}:nth-child(${i})`)
      e = p
    }
    return parts.join('>')
  }
  const cells = root.querySelectorAll('td, th')
  for (const td of Array.from(cells) as HTMLElement[]) {
    if (td.querySelector('input, select, textarea, img, table')) continue
    if ((td as HTMLElement).closest('table.emp')) continue // list tables: mobile CSS owns sizing; never shrink to ~6px
    const oneToken = !/\s/.test((td.textContent || '').trim())
    td.style.whiteSpace = 'nowrap'
    const sw = td.scrollWidth, cw = td.clientWidth
    if (sw <= cw + 1 && !(oneToken && sw > cw - 3 && cw > 10)) { td.style.whiteSpace = ''; continue }
    const base = parseFloat(getComputedStyle(td).fontSize) || 12
    let fs = base
    if (sw > cw + 1) {
      while (td.scrollWidth > td.clientWidth + 1 && fs > base * MIN) {
        fs -= 0.5
        td.style.fontSize = fs + 'px'
      }
      if (td.scrollWidth > td.clientWidth + 1) { td.style.fontSize = ''; td.style.whiteSpace = ''; continue }
    } else {
      // borderline single token (like an Emirates ID): shrink a visible notch so it sits comfortably on one line
      fs = Math.max(base * MIN, Math.min(base * (cw - 4) / sw, base * 0.9))
      if (fs > base * 0.98) { td.style.whiteSpace = ''; continue }
    }
    rules.push(`${scope(td)}{white-space:nowrap;font-size:${fs.toFixed(1)}px}`)
    td.style.fontSize = ''
    td.style.whiteSpace = ''
  }
  style.textContent = rules.join('\n')
}
