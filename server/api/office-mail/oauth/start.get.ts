export default defineEventHandler(async event => {
  oauthNoCache(event)
  await requireUser(event, 'office')
  setResponseHeader(event, 'content-security-policy', "default-src 'none'; form-action 'self'; frame-ancestors 'none'; base-uri 'none'")
  setResponseHeader(event, 'content-type', 'text/html; charset=utf-8')
  const message = !officeMailOAuthConfig() ? 'ربط Gmail ليس جاهزًا بعد.' : '<form method="post"><button type="submit">المتابعة إلى Google</button></form>'
  return `<!doctype html><html lang="ar" dir="rtl"><meta charset="UTF-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>ربط Gmail للمكتب</title><h1>ربط Gmail للمكتب</h1><p>صندوق الاستقبال المعتمد: ${officeMailAccount}. الصلاحية المطلوبة قراءة فقط. هذه الخطوة لا تشغّل قراءة البريد أو ترسل أي رسائل.</p>${message}</html>`
})
