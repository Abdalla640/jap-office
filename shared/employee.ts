import { z } from 'zod'
const iso = z.string().regex(/^\d{4}-\d{2}-\d{2}$/).refine(s => !isNaN(Date.parse(s)), 'bad date')
const opt = <T extends z.ZodTypeAny>(t: T) => t.nullish().transform(v => (v === '' || v === undefined ? null : v))
export const today = () => new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Dubai' })
export const EmployeeInput = z.object({
  file_no: z.string().trim().regex(/^[A-Za-z0-9]{1,20}$/),
  name_en: z.string().trim().min(2).max(200),
  name_ar: opt(z.string().trim().max(200)),
  nationality: opt(z.string().trim().max(80)),
  gender: z.enum(['m', 'f', '']).nullish().transform(v => v || null),
  job_title: opt(z.string().trim().max(120)),
  job_title_ar: opt(z.string().trim().max(120)),
  work_place_ar: z.string().trim().min(1).max(120).default('قصر جبل علي'),
  work_place_en: z.string().trim().min(1).max(120).default('Jebel Ali Palace'),
  passport_no: opt(z.string().trim().max(40)),
  passport_expiry: opt(iso), emirates_id_expiry: opt(iso), visa_expiry: opt(iso),
  date_of_birth: opt(iso.refine(s => s >= '1900-01-01' && s <= today(), 'dob range')),
  join_date: opt(iso.refine(s => s >= '1950-01-01' && s <= today(), 'join range')),
  basic_salary: opt(z.coerce.number().min(0).max(10000000)),
  total_salary: opt(z.coerce.number().min(0).max(10000000)),
  residence_file_no: opt(z.string().trim().max(40)),
  emirates_id_no: opt(z.string().trim().max(40)),
  notes: opt(z.string().max(4000)),
  passport_issue: opt(z.string().trim().max(20)),
  visa_from: opt(z.string().trim().max(20)),
  phone_dubai: opt(z.string().trim().max(40)),
  phone_home: opt(z.string().trim().max(40)),
  last_travel_date: opt(iso), last_return_date: opt(iso),
  status: z.enum(['active','leave','ended']).default('active')
})
export type EmployeeInputT = z.infer<typeof EmployeeInput>
