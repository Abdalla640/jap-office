import { randomBytes } from 'node:crypto'
import type { H3Event } from 'h3'
import { parsePermissions, type Permission } from '../../shared/permissions'
export type SessionUser = { id: number, username: string, role: 'office' | 'manager', permissions: Permission[] | null }
export async function createSession(event: H3Event, userId: number, remember: boolean) {
  const id = randomBytes(32).toString('hex')
  const secs = remember ? 14 * 86400 : 2 * 3600
  await db().execute('INSERT INTO sessions (id,user_id,expires_at) VALUES (?,?,DATE_ADD(NOW(), INTERVAL ? SECOND))', [id, userId, secs])
  setCookie(event, 'jap_sid', id, { httpOnly: true, sameSite: 'lax', path: '/', maxAge: secs, secure: getRequestProtocol(event, { xForwardedProto: true }) === 'https' })
}
export async function getUser(event: H3Event): Promise<SessionUser | null> {
  const sid = getCookie(event, 'jap_sid')
  if (!sid) return null
  const [rows] = await db().execute('SELECT u.id,u.username,u.role,u.permissions FROM sessions s JOIN users u ON u.id=s.user_id WHERE s.id=? AND s.expires_at>NOW()', [sid]) as any
  return rows[0] ? { ...rows[0], permissions: parsePermissions(rows[0].permissions) } : null
}
export async function requireUser(event: H3Event, role?: 'office' | 'manager') {
  const u = await getUser(event)
  if (!u) throw createError({ statusCode: 401, statusMessage: 'unauthenticated' })
  if (role && u.role !== role) throw createError({ statusCode: 403, statusMessage: 'forbidden' })
  return u
}
