// Letter page fitting: one A4 page whenever the letter genuinely fits
// (spacing tightens in tiers t1/t2 first, the font size never changes),
// two pages only for a genuinely long letter, QR/ref/verify tail always
// on the LAST page at the very bottom.
// Self-contained on purpose: the SAME functions run in the browser (screen
// preview) and inside Chromium (PDF), so screen and PDF agree. Every
// exported function must stay self-contained (no module-level helpers):
// pdf.ts stringifies them into Chromium.
// Markup splitPages expects: .pg[data-pg="1"] and .pg[data-pg="2"], each
// with [data-host] (the positioned body box), the first also with .nodes
// (blocks) and .tail; the second with an empty .nodes.

// True when the letter body blocks spill past the tail (verify note / red
// line / QR) or past the bottom of one page/flow box. The body is
// distributed with safe space-evenly, so a fitting letter ends exactly at
// the tail; only real overflow pushes the last block beyond it.
export function letterOverflows(flow: any, reservePx = 0): boolean {
  if (!flow) return false
  const body = flow.querySelector('.tiptap, .nodes') || flow
  const tailCls = ['tail', 'vn', 'red', 'qr', 'qrb']
  const kids = [...body.children].filter((c: any) => !tailCls.some(k => c.classList?.contains(k)))
  if (!kids.length) return false
  const last = kids[kids.length - 1]
  const tail = [...flow.children].find((c: any) => tailCls.some(k => c.classList?.contains(k)))
  const limit = tail ? tail.getBoundingClientRect().top : flow.getBoundingClientRect().bottom
  const tol = Math.max(2, flow.getBoundingClientRect().height * 0.004)
  let mb = 0
  try { mb = parseFloat(getComputedStyle(last).marginBottom) || 0 } catch { /* no layout */ }
  if (last.getBoundingClientRect().bottom + mb + reservePx > limit + tol) return true
  return body.scrollHeight > body.clientHeight + tol && last.getBoundingClientRect().bottom > body.getBoundingClientRect().bottom + tol
}

export function splitPages(root: any): { pages: number, overflow: boolean } {
  const p1 = root.querySelector('.pg[data-pg="1"]'), p2 = root.querySelector('.pg[data-pg="2"]')
  if (!p1 || !p2) return { pages: 1, overflow: false }
  const n1 = p1.querySelector('.nodes'), n2 = p2.querySelector('.nodes')
  const tail = p1.querySelector('.tail') || p2.querySelector('.tail')
  const host = (p: any) => p.querySelector('[data-host]')
  const relBottom = (el: any, page: any) => {
    let mb = 0
    try { mb = parseFloat(getComputedStyle(el).marginBottom) || 0 } catch { /* no layout */ }
    return el.getBoundingClientRect().bottom + mb - page.getBoundingClientRect().top
  }
  // Reset: every block back on page 1, tail after the blocks there, so
  // re-running after a tier change measures from a clean state.
  while (n2.firstChild) n1.appendChild(n2.firstChild)
  if (tail) host(p1).appendChild(tail)
  p2.style.display = ''
  const footLimit = (p: any) => {
    const f = p.querySelector('.lf, .ft')
    return f ? f.getBoundingClientRect().top - p.getBoundingClientRect().top - p.getBoundingClientRect().height * 0.012
      : host(p).getBoundingClientRect().bottom - p.getBoundingClientRect().top
  }
  // Blocks must end where the tail begins; the tail must stay above the
  // footer. Measure the ACTUAL last block, never the fixed body box
  // (the old bug: the box bottom is always past the limit, so every
  // letter was split leaving only the title on page 1).
  const limit = (p: any) => {
    const t = p.querySelector('.tail')
    return t ? Math.min(footLimit(p), t.getBoundingClientRect().top - p.getBoundingClientRect().top) : footLimit(p)
  }
  const contentBottom = (p: any) => {
    const nodes = p.querySelector('.nodes')
    const kids = nodes ? [...nodes.children] : []
    return kids.length ? Math.max(...kids.map((k: any) => relBottom(k, p)))
      : host(p).getBoundingClientRect().top - p.getBoundingClientRect().top
  }
  const tol = (p: any) => Math.max(2, p.getBoundingClientRect().height * 0.004)
  let moved = 0
  while (n1.children.length > 1 && contentBottom(p1) > limit(p1) + tol(p1)) {
    n2.insertBefore(n1.lastElementChild, n2.firstChild); moved++
  }
  let last = moved ? p2 : p1
  if (tail && last === p2) host(p2).appendChild(tail)
  // One block alone still spilling: the tail alone goes to page 2 so the
  // QR/ref are never clipped off the bottom of page 1.
  if (!moved && tail && contentBottom(p1) > limit(p1) + tol(p1)) { host(p2).appendChild(tail); last = p2 }
  p2.style.display = last === p2 ? '' : 'none'
  p2.setAttribute('data-used', last === p2 ? '1' : '0')
  const overflow = last === p2 && (contentBottom(p2) > limit(p2) + tol(p2)
    || (!!tail && relBottom(tail, p2) > footLimit(p2) + tol(p2)))
  return { pages: last === p2 ? 2 : 1, overflow }
}

// Render-time auto-fit for static markup (PDF / print fallback): try the
// normal spacing first, then t1, then t2; keep the first tier that fits
// one page. A genuinely long two-page letter keeps normal spacing.
// splitFn is passed in so this can be stringified into Chromium.
export function fitLetter(root: any, splitFn: any): { pages: number, tier: number, overflow: boolean } {
  const secs = root.querySelectorAll ? [...root.querySelectorAll('.pgsec')] : []
  const scopes = secs.length ? secs : [root]
  let result = { pages: 1, tier: 0, overflow: false }
  for (const scope of scopes) {
    const pgs = scope.querySelectorAll('.pg[data-pg]')
    const setTier = (tier: number) => {
      const targets = pgs.length ? [...pgs, ...scope.querySelectorAll('[data-host]')] : [...scope.querySelectorAll('.b, .flow')]
      for (const el of targets) { el.classList.remove('t1', 't2'); if (tier) el.classList.add('t' + tier) }
    }
    if (pgs.length && splitFn) {
      let done = false
      for (const tier of [0, 1, 2]) {
        setTier(tier)
        const r = splitFn(scope)
        if (r.pages === 1) { result = { pages: 1, tier, overflow: false }; done = true; break }
      }
      if (!done) { setTier(0); const r = splitFn(scope); result = { pages: r.pages, tier: 0, overflow: r.overflow } }
    } else {
      const flow = scope.querySelector('.b, .flow')
      if (!flow) continue
      let tier = 2, over = true
      for (const t of [0, 1, 2]) {
        setTier(t)
        const tailCls = ['tail', 'vn', 'red', 'qr', 'qrb']
        const kids = [...flow.children].filter((c: any) => !tailCls.some(k => c.classList?.contains(k)))
        const tailEl = [...flow.children].find((c: any) => tailCls.some(k => c.classList?.contains(k)))
        const lim = tailEl ? tailEl.getBoundingClientRect().top : flow.getBoundingClientRect().bottom
        const tol = Math.max(2, flow.getBoundingClientRect().height * 0.004)
        let mb = 0
        try { mb = kids.length ? parseFloat(getComputedStyle(kids[kids.length - 1]).marginBottom) || 0 : 0 } catch { /* no layout */ }
        over = kids.length ? kids[kids.length - 1].getBoundingClientRect().bottom + mb > lim + tol : false
        tier = t
        if (!over) break
      }
      result = { pages: 1, tier, overflow: over }
    }
  }
  return result
}
