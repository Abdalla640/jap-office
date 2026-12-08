// Two-page letters: moves whole blocks from page 1 to page 2 until page 1 fits above the footer, then puts the QR/ref/verify tail on the LAST page.
// Self-contained on purpose: the SAME function runs in the browser (screen preview) and inside Chromium (PDF), so screen and PDF agree.
// Markup it expects: .pg[data-pg="1"] and .pg[data-pg="2"], each with [data-host] (the positioned body box), the first also with .nodes (blocks) and .tail; the second with an empty .nodes.
export function splitPages(root: any): { pages: number, overflow: boolean } {
  const p1 = root.querySelector('.pg[data-pg="1"]'), p2 = root.querySelector('.pg[data-pg="2"]')
  const n1 = p1.querySelector('.nodes'), n2 = p2.querySelector('.nodes'), tail = p1.querySelector('.tail')
  const host = (p: any) => p.querySelector('[data-host]')
  const limit = (p: any) => { const f = p.querySelector('.lf, .ft'); return f.getBoundingClientRect().top - p.getBoundingClientRect().top - p.getBoundingClientRect().height * 0.012 }
  const bottom = (p: any) => host(p).getBoundingClientRect().bottom - p.getBoundingClientRect().top
  while (n2.firstChild) n2.removeChild(n2.firstChild)
  let moved = 0
  if (tail) tail.parentNode.removeChild(tail)
  while (bottom(p1) > limit(p1) && n1.children.length > 1) { n2.insertBefore(n1.lastElementChild, n2.firstChild); moved++ }
  let last = moved ? p2 : p1
  if (tail) host(last).appendChild(tail)
  if (!moved && tail && bottom(p1) > limit(p1)) { host(p2).appendChild(tail); last = p2 }
  p2.style.display = last === p2 ? '' : 'none'
  p2.setAttribute('data-used', last === p2 ? '1' : '0')
  return { pages: last === p2 ? 2 : 1, overflow: last === p2 && bottom(p2) > limit(p2) }
}
