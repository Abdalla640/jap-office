// Mulkiya card images generated from Darb garage data (Abdullah 2026-12-16):
// Darb shows a gold Vehicle License front/back but offers no download, so the
// site renders the same card from the synced data. Pure + escaped; SVG only.
const esc = (v: unknown) => String(v ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;')
  .replace(/>/g, '&gt;').replace(/"/g, '&quot;')
const S = (v: unknown, d = '—') => { const s = String(v ?? '').trim(); return s || d }
const D = (v: unknown) => {
  const s = String(v ?? '').slice(0, 10)
  return /^\d{4}-\d{2}-\d{2}$/.test(s) ? `${s.slice(8)}/${s.slice(5, 7)}/${s.slice(0, 4)}` : '—'
}
export const MULKIYA_OWNER = 'SHK. SAEED BIN MAKTOUM BIN RASHID'
function row(x: number, y: number, label: string, value: unknown, w = 420) {
  return `<text x="${x}" y="${y}" font-size="21" fill="#6b5320">${esc(label)}</text>`
    + `<text x="${x}" y="${y + 34}" font-size="30" font-weight="700" fill="#2b2108">${esc(S(value)).slice(0, Math.floor(w / 17))}</text>`
}
function card(title: string, sub: string, body: string) {
  return `<svg xmlns="http://www.w3.org/2000/svg" width="1000" height="630" viewBox="0 0 1000 630">`
    + `<defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1">`
    + `<stop offset="0" stop-color="#f6e27a"/><stop offset=".55" stop-color="#d4af37"/><stop offset="1" stop-color="#b8860b"/>`
    + `</linearGradient></defs>`
    + `<rect width="1000" height="630" rx="36" fill="url(#g)"/>`
    + `<rect x="22" y="22" width="956" height="586" rx="28" fill="none" stroke="#8a6d1f" stroke-width="3"/>`
    + `<circle cx="880" cy="105" r="58" fill="none" stroke="#8a6d1f" stroke-width="4"/>`
    + `<text x="880" y="122" text-anchor="middle" font-size="34" font-weight="800" fill="#6b5320">UAE</text>`
    + `<text x="60" y="92" font-family="Arial,sans-serif" font-size="44" font-weight="800" fill="#2b2108">${esc(title)}</text>`
    + `<text x="60" y="132" font-family="Arial,sans-serif" font-size="26" fill="#6b5320">${esc(sub)}</text>`
    + `<g font-family="Arial,sans-serif">${body}</g>`
    + `<text x="60" y="582" font-family="Arial,sans-serif" font-size="20" fill="#6b5320">نسخة من بيانات درب — Darb data copy</text></svg>`
}
export function mulkiyaFrontSvg(v: any): string {
  const plate = `${S(v?.plate_code, '')} ${S(v?.plate_no, '')}`.trim()
  return card('Vehicle License', 'رخصة مركبة — الوجه الأمامي',
    row(60, 205, 'Owner / المالك', MULKIYA_OWNER, 760)
    + row(60, 315, 'Plate / رقم اللوحة', plate)
    + row(540, 315, 'Emirate / الإمارة', `${S(v?.emirate)} / ${S(v?.category)}`)
    + row(60, 425, 'Mulkiya Expiry / انتهاء الملكية', D(v?.mulkiya_expiry))
    + row(540, 425, 'Insurance Expiry / انتهاء التأمين', D(v?.insurance_expiry))
    + row(60, 525, 'Insurer / شركة التأمين', v?.insurer, 460)
    + row(540, 525, 'Policy / رقم الوثيقة', v?.policy_no))
}
export function mulkiyaBackSvg(v: any): string {
  const type = v?.vehicle_type === 'boat_trailer' ? 'Boat Trailer / مقطورة قوارب' : 'Car / سيارة'
  return card('Vehicle Information', 'بيانات المركبة — الوجه الخلفي',
    row(60, 205, 'Make / الصنع', v?.make)
    + row(540, 205, 'Model / الطراز', v?.model)
    + row(60, 315, 'Year / سنة الصنع', v?.year)
    + row(540, 315, 'Color / اللون', v?.color)
    + row(60, 425, 'Type / النوع', type)
    + row(540, 425, 'Engine / رقم المحرك', v?.engine)
    + row(60, 525, 'Chassis / رقم الشاسيه', v?.chassis, 880))
}
