// Office notifications for every addition/edit in the site (Abdullah, 2026-12-16):
// any addition or edit goes to the office bell, including the manager's approval.
// audit() is the single choke point every mutation already passes through in the
// same transaction, so the notice is derived there — a new endpoint that audits
// (the standing rule) notifies automatically, with no per-endpoint wiring to forget.
export type OfficeNotice = { kind: string, title_ar: string, title_en: string, body_ar: string, body_en: string, link: string, file_no: string | null }

// Not additions/edits (sign-in, downloads/exports), or already notified with a
// richer notice at the source (permit / medical / office-mail filing).
const SKIP = new Set([
  'login', 'login_failed', 'backup_download', 'employees_export',
  'permit_create', 'permit_duplicate', 'medical_email_filed', 'office_mail_auto_filed'
])

const TITLES: Record<string, [string, string]> = {
  request_approve: ['اعتمد المدير طلبًا', 'Manager approved a request'],
  request_reject: ['رفض المدير طلبًا', 'Manager rejected a request'],
  request_return: ['أعاد المدير طلبًا للتعديل', 'Manager returned a request for edit'],
  request_submit: ['أُرسل طلب لاعتماد المدير', 'Request sent for manager approval'],
  request_cancel: ['أُلغي طلب', 'Request cancelled'],
  letter_draft: ['أُضيف خطاب/طلب جديد', 'New letter/request added'],
  letter_edit: ['عُدّل خطاب/طلب', 'Letter/request edited'],
  letter_copy: ['نُسخ خطاب/طلب', 'Letter/request copied'],
  letter_delete: ['حُذف خطاب/طلب', 'Letter/request deleted'],
  letter_issue: ['صدر خطاب/طلب', 'Letter/request issued'],
  letter_void: ['أُلغي خطاب صادر', 'Issued letter voided'],
  void: ['أُلغي خطاب صادر', 'Issued letter voided'],
  delete: ['حُذف خطاب/طلب', 'Letter/request deleted'],
  employee_create: ['أُضيف موظف جديد', 'New employee added'],
  employee_update: ['عُدّل ملف موظف', 'Employee file edited'],
  employee_restore: ['استُعيد ملف موظف', 'Employee file restored'],
  document_save: ['أُضيف/عُدّل مستند موظف', 'Employee document added/edited'],
  document_delete: ['حُذف مستند موظف', 'Employee document deleted'],
  document_restore: ['استُعيد مستند موظف', 'Employee document restored'],
  document_bulk: ['رُفعت مستندات بالجملة', 'Documents bulk-uploaded'],
  document_bulk_undo: ['أُلغي رفع مستندات بالجملة', 'Bulk document upload undone'],
  bank_update: ['عُدّلت بيانات بنك موظف', 'Employee bank details edited'],
  insurance_save: ['أُضيف/عُدّل تأمين صحي', 'Health insurance added/edited'],
  insurance_delete: ['حُذف تأمين صحي', 'Health insurance deleted'],
  renewal_flag: ['عُدّلت حالة تجديد موظف', 'Employee renewal flag edited'],
  import: ['استُوردت بيانات موظفين', 'Employee data imported'],
  payroll_add: ['أُضيف سطر مرتبات', 'Payroll row added'],
  payroll_edit: ['عُدّل سطر مرتبات', 'Payroll row edited'],
  payroll_delete: ['حُذف سطر مرتبات', 'Payroll row deleted'],
  payroll_fill: ['مُلئت قائمة مرتبات', 'Payroll list filled'],
  payroll_lock: ['أُقفلت مرتبات شهر', 'Payroll month locked'],
  payroll_unlock: ['فُتح قفل مرتبات شهر', 'Payroll month unlocked'],
  payroll_archive_install: ['أُضيف ملف لأرشيف المرتبات', 'Payroll archive file added'],
  budget_save: ['أُضيفت/عُدّلت ميزانية شهر', 'Monthly budget added/edited'],
  budget_delete: ['حُذفت ميزانية شهر', 'Monthly budget deleted'],
  addressee_save: ['أُضيف/عُدّل مخاطَب محفوظ', 'Saved addressee added/edited'],
  addressee_delete: ['حُذف مخاطَب محفوظ', 'Saved addressee deleted'],
  template_save: ['أُضيف/عُدّل قالب خطاب', 'Letter template added/edited'],
  template_delete: ['حُذف قالب خطاب', 'Letter template deleted'],
  letterhead_save: ['عُدّل الترويسة/الختم', 'Letterhead/stamp edited'],
  letterhead_reset: ['أُعيدت الترويسة/الختم للافتراضي', 'Letterhead/stamp reset'],
  font_default: ['عُدّل خط نوع خطاب', 'Letter type font edited'],
  font_reset: ['أُعيد خط نوع خطاب للافتراضي', 'Letter type font reset'],
  qr_default_save: ['عُدّل مكان/حجم الـQR الافتراضي', 'Default QR position/size edited'],
  user_create: ['أُضيف مستخدم', 'User added'],
  user_update: ['عُدّل مستخدم', 'User edited'],
  password_change: ['غُيّرت كلمة سر', 'Password changed'],
  restore: ['استُعيدت نسخة احتياطية', 'Backup restored'],
  backup_email: ['حُفظت نسخة احتياطية', 'Backup filed'],
  undo: ['تُراجع عن عملية', 'Operation undone'],
  office_mail_outbox_prepared: ['جُهّز إيميل للإرسال', 'Email prepared for sending'],
  office_mail_outbox_approved: ['اعتُمد إيميل للإرسال', 'Email approved for sending'],
  office_mail_sent: ['أُرسل إيميل المكتب', 'Office email sent'],
  office_mail_send_failed: ['فشل إرسال إيميل المكتب', 'Office email failed to send'],
  garage_sync: ['حُدِّث قسم الجراج من درب', 'Garage updated from Darb'],
  garage_sync_due: ['تحديث الجراج الأسبوعي من درب مستحق', 'Weekly Darb garage sync is due'],
  garage_vehicle_edit: ['عُدّلت بيانات سيارة في الجراج', 'Garage vehicle edited'],
  garage_mulkiya_save: ['أُضيفت نسخة ملكية سيارة', 'Vehicle mulkiya copy added']
}

const REQ_TYPES = new Set(['passport', 'renewal', 'return', 'cancel', 'leave', 'employment_en', 'employment_ar', 'employment_free_en', 'employment_free_ar', 'entry_daily', 'covid'])

function linkFor(action: string, entity: string, entityId: string | null, detail: string, fileNo: string | null): string {
  const id = entityId && /^\d+$/.test(entityId) ? entityId : null
  if (entity === 'employee' && fileNo) return `/employees/${encodeURIComponent(fileNo)}`
  if (entity === 'letter' || entity === 'letters') {
    if (!id) return '/letters'
    const type = detail.trim().split(/[\s:]/)[0]
    return REQ_TYPES.has(type) || action.startsWith('request_') ? `/requests/${id}` : `/letters/${id}`
  }
  if (entity === 'payroll' || entity === 'payroll_archive_files' || entity === 'budget') return '/payroll'
  if (entity.startsWith('office_mail')) return '/office-mail-review'
  if (entity === 'garage') return '/garage'
  if (entity === 'user') return '/settings/users'
  if (entity === 'addressee') return '/settings/addressees'
  if (entity === 'template') return '/settings/templates'
  if (entity === 'letterhead') return '/settings/letterhead'
  if (entity === 'backup') return '/settings/backup'
  if (entity === 'type_style' || entity === 'setting') return '/settings'
  return ''
}

export function noticeForAudit(action: string, entity: string, entityId: string | null, detail?: string | null): OfficeNotice | null {
  const d = String(detail ?? '').slice(0, 300)
  if (SKIP.has(action)) return null
  // Manager approval issues the letter (letter_issue) and then audits
  // request_approve — one notice for the approval, not two.
  if (action === 'letter_issue' && d.includes('[manager approval]')) return null
  let title = TITLES[action]
  if (!title && action.startsWith('office_mail_review_'))
    title = ['عولج مرفق إيميل في المراجعة', 'Email attachment processed in review']
  if (!title) title = ['إضافة/تعديل في الموقع', 'Addition/edit in the site']
  const fileNo = entity === 'employee' && entityId && /^\d{4,}$/.test(entityId) ? entityId : null
  const ref = entityId ? ` (${entityId})` : ''
  const body = [d, fileNo ? `ملف ${fileNo}` : ''].filter(Boolean).join(' — ')
  const bodyEn = [d, fileNo ? `file ${fileNo}` : ''].filter(Boolean).join(' — ')
  return {
    kind: action.slice(0, 40),
    title_ar: (title[0] + ref).slice(0, 300),
    title_en: (title[1] + ref).slice(0, 300),
    body_ar: body, body_en: bodyEn,
    link: linkFor(action, entity, entityId, d, fileNo),
    file_no: fileNo
  }
}
