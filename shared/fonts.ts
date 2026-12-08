// Per-type font choice (user: he enlarges fonts himself, the last choice becomes the default for that document type).
export const BASE_PX = 14.5
export const FONT_FAMILIES = ['Times New Roman', 'Arial', 'Tahoma', 'Segoe UI', 'Traditional Arabic', 'Noto Naskh Arabic', 'Noto Sans Arabic', 'Noto Kufi Arabic']
export const FONT_MIN = 10, FONT_MAX = 26
export type FontPref = { size: number, family: string | null }
export const fontCss = (f?: Partial<FontPref> | null) => {
  if (!f) return ''
  let s = ''
  if (f.size && f.size >= FONT_MIN && f.size <= FONT_MAX) s += `--fs:${f.size}px;`
  if (f.family && FONT_FAMILIES.includes(f.family)) s += `--ff:'${f.family}',serif;`
  return s
}
export const sameFont = (a?: Partial<FontPref> | null, b?: Partial<FontPref> | null) => (a?.size ?? BASE_PX) === (b?.size ?? BASE_PX) && (a?.family ?? null) === (b?.family ?? null)
