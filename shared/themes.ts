// Design options in Settings (Abdullah 2026-12-16). Default: sample 2 Clean White, light by default.
export const THEMES = [
  { id: 'royal', ar: 'الزمردي الملكي', en: 'Royal Emerald', subAr: 'عاجي وزمردي وذهبي — عينة 1', subEn: 'Ivory, emerald and gold — sample 1', bg: '#f3efe4', side: '#0c3b2e', card: '#fffdf6', acc: '#0b6b4f', acc2: '#b8932a' },
  { id: 'clean', ar: 'الأبيض النظيف', en: 'Clean White', subAr: 'التصميم المعتمد — عينة 2', subEn: 'Approved design — sample 2', bg: '#f7f7f2', side: '#ffffff', card: '#ffffff', acc: '#0b6b4f', acc2: '#b8932a' },
  { id: 'midnight', ar: 'الليلي الذهبي', en: 'Midnight Gold', subAr: 'غامق وذهبي — عينة 3', subEn: 'Dark and gold — sample 3', bg: '#101014', side: '#0b0b10', card: '#191922', acc: '#c9a227', acc2: '#e8c95a' },
  { id: 'navy', ar: 'الكحلي الرسمي', en: 'Navy Corporate', subAr: 'كحلي وذهبي — عينة 4', subEn: 'Navy and gold — sample 4', bg: '#eef1f6', side: '#10243e', card: '#ffffff', acc: '#1d4e89', acc2: '#c9a227' },
  { id: 'emerald', ar: 'الزمردي الزجاجي', en: 'Emerald Glass', subAr: 'بطاقات زجاجية — عينة 5', subEn: 'Glass cards — sample 5', bg: '#e6f2ec', side: '#063c2c', card: '#ffffff', acc: '#0b8a63', acc2: '#d4af37' },
  { id: 'sand', ar: 'الرمال الملكية', en: 'Sand Royal', subAr: 'بيج رملي وذهبي — عينة 6', subEn: 'Sand beige and gold — sample 6', bg: '#f4ecdd', side: '#e9dcc2', card: '#fffaf0', acc: '#9a6b2f', acc2: '#c9a227' },
  { id: 'grey', ar: 'الرمادي البسيط', en: 'Minimal Grey', subAr: 'رمادي فاتح وأسود — عينة 7', subEn: 'Light grey and black — sample 7', bg: '#f4f4f5', side: '#fafafa', card: '#ffffff', acc: '#18181b', acc2: '#a1a1aa' },
  { id: 'teal', ar: 'التركوازي العصري', en: 'Teal Modern', subAr: 'تركوازي وبرتقالي — عينة 8', subEn: 'Teal and orange — sample 8', bg: '#e8f6f6', side: '#0f4c4c', card: '#ffffff', acc: '#0e7c7c', acc2: '#f08c2e' },
  { id: 'burgundy', ar: 'العنابي الملكي', en: 'Burgundy Royal', subAr: 'عنابي غامق وذهبي — عينة 9', subEn: 'Deep burgundy and gold — sample 9', bg: '#f7eeee', side: '#4a1220', card: '#fffafa', acc: '#7a1f35', acc2: '#c9a227' },
  { id: 'arctic', ar: 'الأزرق القطبي', en: 'Arctic Blue', subAr: 'أزرق فاتح نظيف — عينة 10', subEn: 'Clean light blue — sample 10', bg: '#eef5fb', side: '#e3eff9', card: '#ffffff', acc: '#1f7ac2', acc2: '#7cc4e8' },
  { id: 'carbon', ar: 'الكربوني الليموني', en: 'Carbon Lime', subAr: 'أسود كربوني وليموني — عينة 11', subEn: 'Carbon black and lime — sample 11', bg: '#101210', side: '#0a0c0a', card: '#1a1d1a', acc: '#a8d61e', acc2: '#d8f26a' },
  { id: 'lavender', ar: 'اللؤلؤي البنفسجي', en: 'Lavender Pearl', subAr: 'بنفسجي فاتح ناعم — عينة 12', subEn: 'Soft light lavender — sample 12', bg: '#f4f0fb', side: '#ece4f8', card: '#ffffff', acc: '#7c5cbf', acc2: '#c4a8e8' },
  { id: 'copper', ar: 'النحاسي الصحراوي', en: 'Desert Copper', subAr: 'بني صحراوي ونحاسي — عينة 13', subEn: 'Desert brown and copper — sample 13', bg: '#f7efe6', side: '#4a2c17', card: '#fffaf4', acc: '#b45f26', acc2: '#e08a3c' },
] as const
export const THEME_IDS = THEMES.map(t => t.id)
export const DEFAULT_THEME = 'clean'
