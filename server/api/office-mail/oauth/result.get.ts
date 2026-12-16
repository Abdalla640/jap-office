export default defineEventHandler(async event => {
  oauthNoCache(event)
  setResponseHeader(event, 'content-security-policy', "default-src 'none'; frame-ancestors 'none'; base-uri 'none'")
  setResponseHeader(event, 'content-type', 'text/html; charset=utf-8')
  const status = getQuery(event).status
  const messages: Record<string, string> = { signin: 'سجّل الدخول لحساب المكتب في JAP وابدأ الربط من جديد.', unavailable: 'ربط Gmail ليس جاهزًا بعد.', expired: 'رابط الموافقة انتهى أو لا يطابق الجلسة. ابدأ الربط من جديد.', wrong_account: 'اختر حساب بريد المكتب عند الموافقة.', not_connected: 'لم يكتمل ربط Gmail. لم يتم حفظ بيانات الربط.', already_connected: 'ربط Gmail موجود بالفعل ولم يتم استبداله.' }
  const user = await getUser(event)
  let message = messages.signin
  if (user?.role === 'office') {
    if (status === 'connected_read' || status === 'connected_send' || status === 'connected') {
      const send = status === 'connected_send'
      const [[grant]] = await db().query('SELECT 1 FROM office_gmail_grant WHERE id=?', [send ? 2 : 1]) as any
      message = grant
        ? (send ? 'تم حفظ ربط Gmail للإرسال فقط. لا يُرسل شيء إلا برسالة معتمدة ومفتاح تشغيل الإرسال.' : 'تم حفظ ربط Gmail للقراءة فقط. قراءة البريد الآلية تعمل بمفتاح تشغيلها المنفصل.')
        : messages.not_connected
    } else message = typeof status === 'string' && Object.hasOwn(messages,status) ? messages[status] : messages.not_connected
  }
  return `<!doctype html><html lang="ar" dir="rtl"><meta charset="UTF-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>ربط Gmail للمكتب</title><h1>ربط Gmail للمكتب</h1><p>${message}</p></html>`
})
