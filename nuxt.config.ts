export default defineNuxtConfig({
  compatibilityDate: '2026-12-01',
  modules: ['@nuxt/ui', '@nuxtjs/i18n'],
  css: ['~/assets/css/main.css'],
  ssr: true,
  i18n: {
    strategy: 'prefix',
    defaultLocale: 'ar',
    locales: [
      { code: 'ar', language: 'ar-AE', dir: 'rtl', name: 'العربية', file: 'ar.json' },
      { code: 'en', language: 'en-AE', dir: 'ltr', name: 'English', file: 'en.json' }
    ],
    langDir: 'locales',
    detectBrowserLanguage: false
  },
  runtimeConfig: {
    db: { host: '127.0.0.1', port: 3306, user: 'jap', password: '', database: 'jap' }
  },
  devtools: { enabled: false },
  nitro: { externals: { external: ['tesseract.js', 'tesseract.js-core'] } }
})
