// Plain table print (his Dec 9 correction: "خليها عاديه" - simple clean table, no letterhead,
// no gold header, no contact footer). Prints exactly the currently visible columns and rows.
export function useTablePrint() {
  return function printTable(opts: { title: string, headers: string[], rows: (string | number)[][], dir?: 'rtl' | 'ltr' }) {
    const esc = (v: any) => String(v ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
    const now = new Date()
    const p = (n: number) => String(n).padStart(2, '0')
    const date = `${p(now.getDate())}/${p(now.getMonth() + 1)}/${now.getFullYear()}`
    const html = `<!doctype html><html dir="${opts.dir || 'rtl'}"><head><meta charset="utf-8"><title>${esc(opts.title)}</title><style>
body{font-family:Tahoma,Arial,sans-serif;margin:12mm;color:#000}
h1{font-size:15pt;margin:0 0 2mm}
.meta{font-size:9pt;color:#444;margin-bottom:5mm}
table{width:100%;border-collapse:collapse}
th,td{border:1px solid #888;padding:1.8mm 2mm;font-size:10pt;text-align:center}
th{background:#eee}
</style></head><body>
<h1>${esc(opts.title)}</h1>
<div class="meta"><span>${date}</span> &nbsp;·&nbsp; <span>${opts.rows.length}</span></div>
<table><thead><tr>${opts.headers.map(h => `<th>${esc(h)}</th>`).join('')}</tr></thead>
<tbody>${opts.rows.map(r => `<tr>${r.map(c => `<td>${esc(c)}</td>`).join('')}</tr>`).join('')}</tbody></table>
<script>window.onload = () => { window.print() }<\/script>
</body></html>`
    const w = window.open('', '_blank')
    if (!w) return
    w.document.open(); w.document.write(html); w.document.close()
  }
}
