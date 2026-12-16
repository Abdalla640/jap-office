import { z } from 'zod'
export const NewUser = z.object({ username: z.string().trim().regex(/^[A-Za-z0-9_.-]{3,40}$/), role: z.enum(['office', 'manager']), password: z.string().min(8).max(200) })
export const UserPatch = z.object({ role: z.enum(['office', 'manager']).optional(), active: z.boolean().optional(), password: z.string().min(8).max(200).optional(), permissions: z.array(z.enum(['employees','letters','payroll','garage','insurance','reports','settings','users'])).nullable().optional() })
