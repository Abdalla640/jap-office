// Mulkiya cards matching Darb gold Vehicle License layout (Abdullah 2026-12-16).
const esc = (v: unknown) => String(v ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')
const S = (v: unknown, d = '—') => { const s = String(v ?? '').trim(); return s || d }
const D = (v: unknown) => { const s = String(v ?? '').slice(0, 10); return /^\d{4}-\d{2}-\d{2}$/.test(s) ? `${s.slice(8)}/${s.slice(5, 7)}/${s.slice(0, 4)}` : '—' }
export const MULKIYA_OWNER = 'SHK. SAEED BIN MAKTOUM BIN RASHID'
function field(x: number, y: number, ar: string, en: string, value: unknown, w = 400) {
  return `<text x="${x}" y="${y}" font-size="20" fill="#7a5c14">${esc(ar)} · ${esc(en)}</text>`
    + `<text x="${x}" y="${y + 36}" font-size="31" font-weight="700" fill="#241a04">${esc(S(value)).slice(0, Math.floor(w / 17))}</text>`
    + `<line x1="${x}" y1="${y + 50}" x2="${x + w}" y2="${y + 50}" stroke="#a8842a" stroke-width="1.5" opacity=".55"/>`
}
function card(titleAr: string, titleEn: string, body: string) {
  return `<svg xmlns="http://www.w3.org/2000/svg" width="1000" height="630" viewBox="0 0 1000 630">`
    + `<defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#f9e79a"/><stop offset=".45" stop-color="#e3c35c"/><stop offset=".75" stop-color="#c49a2e"/><stop offset="1" stop-color="#9c7718"/></linearGradient>`
    + `<radialGradient id="e" cx=".5" cy=".4" r=".7"><stop offset="0" stop-color="#fff3c4"/><stop offset="1" stop-color="#b8860b"/></radialGradient></defs>`
    + `<rect width="1000" height="630" rx="40" fill="url(#g)"/>`
    + `<path d="M0 470 Q 320 380 560 470 T 1000 440 V630 H0 Z" fill="#8a6d1f" opacity=".18"/>`
    + `<path d="M0 520 Q 340 440 600 520 T 1000 500 V630 H0 Z" fill="#6b5320" opacity=".14"/>`
    + `<rect x="20" y="20" width="960" height="590" rx="32" fill="none" stroke="#7a5c14" stroke-width="3"/>`
    + `<circle cx="500" cy="92" r="52" fill="url(#e)" stroke="#7a5c14" stroke-width="3"/>`
    + `<text x="500" y="86" text-anchor="middle" font-family="Arial,sans-serif" font-size="26" font-weight="800" fill="#5c430c">UAE</text>`
    + `<text x="500" y="114" text-anchor="middle" font-family="Arial,sans-serif" font-size="17" fill="#5c430c">الإمارات</text>`
    + `<text x="940" y="78" text-anchor="end" font-family="Arial,sans-serif" font-size="40" font-weight="800" fill="#241a04">${esc(titleAr)}</text>`
    + `<text x="60" y="78" font-family="Arial,sans-serif" font-size="40" font-weight="800" fill="#241a04">${esc(titleEn)}</text>`
    + `<line x1="60" y1="158" x2="940" y2="158" stroke="#7a5c14" stroke-width="2.5"/>`
    + `<g font-family="Arial,sans-serif">${body}</g></svg>`
}
export function mulkiyaFrontSvg(v: any): string {
  const plate = `${S(v?.plate_code, '')} ${S(v?.plate_no, '')}`.trim()
  return card('رخصة مركبة', 'Vehicle License',
    field(60, 205, 'المالك', 'Owner', MULKIYA_OWNER, 560)
    + `<rect x="660" y="180" width="280" height="92" rx="14" fill="#fffdf4" stroke="#241a04" stroke-width="4"/>`
    + `<text x="800" y="238" text-anchor="middle" font-family="Arial,sans-serif" font-size="46" font-weight="800" fill="#241a04">${esc(plate)}</text>`
    + `<text x="800" y="264" text-anchor="middle" font-family="Arial,sans-serif" font-size="19" fill="#7a5c14">${esc(S(v?.emirate))} · ${esc(S(v?.category))}</text>`
    + field(60, 330, 'انتهاء الملكية', 'Expiry Date', D(v?.mulkiya_expiry))
    + field(540, 330, 'انتهاء التأمين', 'Insurance Expiry', D(v?.insurance_expiry))
    + field(60, 455, 'شركة التأمين', 'Insurer', v?.insurer)
    + field(540, 455, 'رقم الوثيقة', 'Policy No.', v?.policy_no)
    + field(60, 560, 'الإمارة', 'Emirate', `${S(v?.emirate)} / ${S(v?.category)}`, 880))
}
export function mulkiyaBackSvg(v: any): string {
  const type = v?.vehicle_type === 'boat_trailer' ? 'Boat Trailer / مقطورة قوارب' : 'Car / سيارة'
  return card('بيانات المركبة', 'Vehicle Information',
    field(60, 205, 'الصنع', 'Make', v?.make) + field(540, 205, 'الطراز', 'Model', v?.model)
    + field(60, 330, 'سنة الصنع', 'Year', v?.year) + field(540, 330, 'اللون', 'Color', v?.color)
    + field(60, 455, 'النوع', 'Type', type) + field(540, 455, 'رقم المحرك', 'Engine No.', v?.engine)
    + field(60, 560, 'رقم الشاسيه', 'Chassis No.', v?.chassis, 880))
}
