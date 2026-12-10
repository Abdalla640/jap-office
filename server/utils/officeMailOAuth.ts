import { createCipheriv, createDecipheriv, createHash, createHmac, randomBytes, timingSafeEqual } from 'node:crypto'
import type { H3Event } from 'h3'
export const officeMailAccount = 'spam7959@gmail.com'
export const officeMailLabel = 'JAP-Office-Forwarded'
export const officeMailScope = 'https://www.googleapis.com/auth/gmail.readonly'
export const officeMailOrigin = 'https://jap-office-production.up.railway.app'
export const officeMailRedirect = `${officeMailOrigin}/api/office-mail/oauth/callback`
export const officeMailCookie = '__Host-jap-mail-oauth'
export const officeMailCookieOptions = { httpOnly: true, sameSite: 'lax' as const, secure: true, path: '/', maxAge: 600 };
export const oauthHash = (secret: string) => createHash('sha256').update(secret).digest('base64url')
export const oauthRandom = () => randomBytes(32).toString('base64url')
export const oauthNoCache = (event: H3Event) => setResponseHeaders(event, { 'cache-control': 'no-store', 'referrer-policy': 'no-referrer', 'x-content-type-options': 'nosniff' })
export function sameOAuthValue(a: string, b: string) { return timingSafeEqual(Buffer.from(oauthHash(a)), Buffer.from(oauthHash(b))) }
export function officeMailOAuthConfig() {
  const { GMAIL_CLIENT_ID: id, GMAIL_CLIENT_SECRET: secret, JAP_GMAIL_OAUTH_KEY: raw } = process.env
  if (!id?.endsWith('.apps.googleusercontent.com') || !secret || !raw || !/^[0-9a-f]{64}$/i.test(raw)) return null
  return { id, secret, key: Buffer.from(raw, 'hex') }
}
export function sealOfficeMailToken(value: string, key: Buffer, id: string) {
  const iv = randomBytes(12)
  const cipher = createCipheriv('aes-256-gcm', key, iv)
  cipher.setAAD(Buffer.from(`jap-gmail-v1|${officeMailAccount}|${id}`))
  const ciphertext = Buffer.concat([cipher.update(value, 'utf8'), cipher.final()])
  return `v1.${iv.toString('base64url')}.${cipher.getAuthTag().toString('base64url')}.${ciphertext.toString('base64url')}`
}

export function openOfficeMailToken(data: string, key: Buffer, id: string) {
  const [version, iv, tag, encrypted, extra] = data.split('.')
  if (version !== 'v1' || !iv || !tag || !encrypted || extra) throw new Error('Invalid Gmail grant')
  const decipher = createDecipheriv('aes-256-gcm', key, Buffer.from(iv, 'base64url'))
  decipher.setAAD(Buffer.from(`jap-gmail-v1|${officeMailAccount}|${id}`))
  decipher.setAuthTag(Buffer.from(tag, 'base64url'))
  return Buffer.concat([decipher.update(Buffer.from(encrypted, 'base64url')), decipher.final()]).toString('utf8')
}

// The start page uses no-referrer. Some browsers then send Origin: null on its form POST.
// Bind that form to the signed-in JAP session rather than accepting a POST on cookie attributes alone.
export function officeMailStartProof(key: Buffer, sessionId: string, now = Date.now()) {
  const expires = String(now + 600_000)
  const signature = createHmac('sha256', key).update(`jap-oauth-start-v1|${sessionId}|${expires}`).digest('base64url')
  return `${expires}.${signature}`
}
export function officeMailStartProofValid(value: unknown, key: Buffer, sessionId: string, now = Date.now()) {
  if (!sessionId || typeof value !== 'string' || !/^\d{13}\.[A-Za-z0-9_-]{43}$/.test(value)) return false
  const expires = Number(value.split('.')[0])
  return expires >= now && expires <= now + 600_000 && sameOAuthValue(value, officeMailStartProof(key, sessionId, expires - 600_000))
}
