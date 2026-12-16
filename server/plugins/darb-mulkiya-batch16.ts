// Retired 2026-12-16: batch16 embedded-image plugin removed. It broke the
// production build (batch5 duplicate const VEH) and bloated the server bundle
// (~45MB base64), so deploys after batch3 never went live. Original Darb
// mulkiya screenshots are applied by darb-mulkiya-v3.ts from server assets.
export default defineNitroPlugin(() => {})
