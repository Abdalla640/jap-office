// Proposed new file: shared/letterSpaces.ts
// Goal (Abdullah): intentional big spaces stay EXACTLY as typed — after save,
// after reopen, and in the PDF — in Arabic, English and tables.
const BLOCK = 'p|div|table|thead|tbody|tfoot|tr|td|th|ul|ol|li|h1|h2|h3|h4|blockquote|hr|br'
// preserveWhitespace:'full' also keeps pretty-printing newlines BETWEEN block tags,
// which ProseMirror turns into spurious "<p>\n</p>" blank paragraphs. Remove only
// newline-bearing whitespace between two block tags. Inline spacing and spaces
// inside a paragraph/cell are never touched.
export function compactBlockWhitespace(html: string): string {
  const re = new RegExp(`(<\\/?(?:${BLOCK})\\b[^>]*>)\\s*\\n\\s*(?=<\\/?(?:${BLOCK})\\b)`, 'gi')
  return String(html ?? '').replace(re, '$1')
}
// One CSS rule set used identically by the editor page and the PDF html, so what
// Abdullah sees on the A4 is what prints. break-spaces: spaces/tabs preserved AND
// lines still wrap (unlike pre, and unlike &nbsp; runs which cannot wrap).
export function letterSpaceCss(scope: string): string {
  return `${scope} p,${scope} li,${scope} td,${scope} th,${scope} h1,${scope} h2,${scope} h3,${scope} h4{white-space:break-spaces;tab-size:4}`
}
