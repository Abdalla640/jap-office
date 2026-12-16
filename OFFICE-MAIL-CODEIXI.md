# ربط إيميل المكتب بـ codeixi — الأوتوميشن

قرار عبدالله 2026-12-16: الموقع يرتبط مباشرة بـ `office@japalace.com`؛
كل ما يصل الإيميل يُحمَّل ويذهب ملف الموظف المؤكد، وغير المؤكد قائمة
مراجعة. **التذاكر مركونة**: مرفق التذكرة يقف في المراجعة ولا يُحفظ تلقائيًا.
هذا الملف يلغي `OFFICE-MAIL-FORWARDING.md` و`OFFICE-OAUTH-ONLY.md`
(حساب التحويل القديم وأصل Railway لم يعودا مستخدمين في الكود).

## ما في الكود الآن

- الحساب الافتراضي `office@japalace.com` والأصل `https://codeixi.com`
  (تجاوز اختياري بـ `JAP_OFFICE_MAIL_ACCOUNT` / `JAP_OFFICE_MAIL_ORIGIN`).
- إصلاح CSP: `form-action 'self' https://accounts.google.com` في صفحة بدء
  الموافقة — كان `'self'` فقط فيحظر المتصفح التحويل إلى Google.
- منحان منفصلان بموافقتين منفصلتين، توكنات مشفرة AES-GCM في
  `office_gmail_grant`: ‏id=1 قراءة `gmail.readonly`، ‏id=2 إرسال
  `gmail.send`. منح القراءة لا يستطيع الإرسال أبدًا والعكس.
- عامل كل 10 دقائق (`server/plugins/office-mail-pipeline.ts`): وارد بعد
  تاريخ البدء فقط ← تسجيل استقبال بلا تكرار ← تحميل المرفقات لحجر خاص
  بالبصمة ← تصنيف ← بوابة مطابقة (دليل قوي + تأكيد اسم/مرسِل موثّق
  للمستندات المستبدِلة) ← حفظ مؤكد أو مراجعة + إشعار. كشف المرتبات يذهب
  `payroll_archive_files`، والمستند العام `hr_documents`.
- الصادر: تجهيز ← بانتظار الاعتماد ← اعتماد باسم شخص ووقته ← إرسال
  Gmail ← سجل إرسال دائم في `office_mail_outbox` + تدقيق. الفشل يعود
  لاعتماد جديد. لا إرسال تلقائي أبدًا.
- واجهة المكتب: `/ar/office-mail-review` (حالة الربط، روابط الموافقتين،
  قائمة المراجعة، الصادر وسجل الإرسال). APIs كلها مكتب فقط.

## مفاتيح التشغيل (كلها مقفولة افتراضيًا، منفصلة)

| المفتاح | المعنى |
|---|---|
| `JAP_OFFICE_MAIL_ENABLE=1` | قراءة الصندوق (مراقبة: كل شيء مراجعة) |
| `JAP_OFFICE_MAIL_FILE_ENABLE=1` | + حفظ تلقائي للمؤكد فقط |
| `JAP_ALLOW_OFFICE_EMAIL=1` و`JAP_OFFICE_MAIL_SEND_ENABLE=1` | إرسال المعتمد فقط |
| `JAP_OFFICE_MAIL_START_UTC=YYYY-MM-DDTHH:mm:ssZ` | لا يُعالج ما قبل هذا التاريخ |

## التهيئة على المضيف (Hostinger — codeixi.com فقط)

1. نسخة احتياطية japv1 موثقة، ثم تشغيل `node scripts/migrate.mjs`
   (خطوات مسماة محروسة: `office_mail_intake`، `office_mail_attachments`،
   `office_mail_outbox`، عمود `purpose`؛ تشغيله مرتين آمن).
2. في Google Cloud: عميل OAuth نوع Web application، وredirect مسجل
   بالحرف: `https://codeixi.com/api/office-mail/oauth/callback`
   وتفعيل Gmail API. الأسرار في متغيرات المضيف فقط، لا في الكود ولا الشات:
   `GMAIL_CLIENT_ID`، `GMAIL_CLIENT_SECRET`، `JAP_GMAIL_OAUTH_KEY`
   (64 حرف hex عشوائي، يُولَّد ويُحفظ على المضيف مباشرة؛ فقدانه يعني
   إعادة موافقة).
3. تخزين خاص خارج مجلد الويب العام: `JAP_PRIVATE_FILES_DIR` لمجلد مثل
   `../jap-private` (أو B2 بـ `B2_ENDPOINT/BUCKET/KEY_ID/APP_KEY`).
   بدونه العامل لا يبدأ.
4. موافقة Google بضغطة صاحب حساب المكتب/عبدالله من داخل الموقع بحساب
   مكتب: `/api/office-mail/oauth/start` للقراءة، ثم
   `/api/office-mail/oauth/start?purpose=send` للإرسال، واختيار
   `office@japalace.com` نفسه. لا تُفوَّض هذه الضغطة ولا تحتاج باسورد في الشات.
5. التفعيل مراحل: قراءة فقط من تاريخ البدء أسبوع مراقبة (كل شيء مراجعة)،
   ثم فتح الحفظ التلقائي، ثم الإرسال برسالة تجريبية معتمدة ومراجعة سجلها.
   الإيقاف الفوري: إزالة مفتاح المرحلة.

ملحوظة: عامل التصاريح/الطبي القديم (صندوق التحويل بالملصق) لا يعمل مع
خط الأنابيب المباشر أبدًا، حتى لا تتكرر المعالجة.
