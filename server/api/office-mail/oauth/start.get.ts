import { officeMailStartProof } from '../../../utils/officeMailOAuth'

export default defineEventHandler(async event => {
  oauthNoCache(event)
  await requireUser(event, 'office')
  // form-action must allow the Google consent redirect that follows the
  // same-site POST (the known blocker: 'self' alone made the browser
  // refuse the 303 to accounts.google.com).
  setResponseHeader(event, 'content-security-policy', "default-src 'none'; form-action 'self' https://accounts.google.com; frame-ancestors 'none'; base-uri 'none'")
  setResponseHeader(event, 'content-type', 'text/html; charset=utf-8')
  const purpose = getQuery(event).purpose === 'send' ? 'send' : 'read'
  const config = officeMailOAuthConfig()
  const sid = getCookie(event, 'jap_sid') || ''
  const label = purpose === 'send' ? 'إرسال فقط' : 'قراءة فقط'
  const message = config && sid
    ? `<form method="post" action="?purpose=${purpose}"><input type="hidden" name="proof" value="${officeMailStartProof(config.key, sid, Date.now(), purpose)}"><button type="submit">المتابعة إلى Google</button></form>`
    : 'ربط Gmail ليس جاهزًا بعد (إعدادات Google على المضيف ناقصة).'
  return `<!doctype html><html lang="ar" dir="rtl"><meta charset="UTF-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>ربط Gmail للمكتب</title><h1>ربط Gmail للمكتب</h1><p>صندوق المكتب: ${officeMailAccount}. الصلاحية المطلوبة: ${label}. اختر حساب المكتب نفسه عند Google. هذه الخطوة تحفظ الموافقة فقط؛ القراءة والإرسال لهما مفاتيح تشغيل منفصلة ولا يعملان من تلقاء نفسيهما.</p>${message}</html>`
})
