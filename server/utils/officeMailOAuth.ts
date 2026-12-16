import { createCipheriv, createDecipheriv, createHash, createHmac, randomBytes, timingSafeEqual } from 'node:crypto'
import type { H3Event } from 'h3'
// Direct office mailbox on the live site (Abdullah, 2026-12-16: link the
// site to office@japalace.com for automation). Env may override only with
// the same shape; defaults are the production values, so no env is needed
// for account/origin. Changing the account invalidates sealed grants (AAD)
// on purpose: re-consent is then required.
const envAccount = (process.env.JAP_OFFICE_MAIL_ACCOUNT || '').trim().toLowerCase()
export const officeMailAccount = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(envAccount) ? envAccount : 'office@japalace.com'
export const officeMailLabel = process.env.JAP_OFFICE_MAIL_LABEL || ''
export const officeMailScope = 'https://www.googleapis.com/auth/gmail.readonly'
export const officeMailSendScope = 'https://www.googleapis.com/auth/gmail.send'
// Two separate grants, consented separately: id 1 = read, id 2 = send.
export type OfficeMailPurpose = 'read' | 'send'
export const officeMailGrantId = (p: OfficeMailPurpose) => p === 'send' ? 2 : 1
export const officeMailScopeFor = (p: OfficeMailPurpose) => p === 'send' ? officeMailSendScope : officeMailScope
const envOrigin = (process.env.JAP_OFFICE_MAIL_ORIGIN || '').trim().replace(/\/+$/, '')
export const officeMailOrigin = /^https:\/\/[a-z0-9.-]+(?::\d+)?$/i.test(envOrigin) ? envOrigin : 'https://codeixi.com'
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
export function sealOfficeMailToken(value: string, key: Buffer, id: string, purpose: OfficeMailPurpose = 'read') {
  const iv = randomBytes(12)
  const cipher = createCipheriv('aes-256-gcm', key, iv)
  cipher.setAAD(Buffer.from(`jap-gmail-v1|${officeMailAccount}|${id}|${purpose}`))
  const ciphertext = Buffer.concat([cipher.update(value, 'utf8'), cipher.final()])
  return `v1.${iv.toString('base64url')}.${cipher.getAuthTag().toString('base64url')}.${ciphertext.toString('base64url')}`
}

export function openOfficeMailToken(data: string, key: Buffer, id: string, purpose: OfficeMailPurpose = 'read') {
  const [version, iv, tag, encrypted, extra] = data.split('.')
  if (version !== 'v1' || !iv || !tag || !encrypted || extra) throw new Error('Invalid Gmail grant')
  const decipher = createDecipheriv('aes-256-gcm', key, Buffer.from(iv, 'base64url'))
  decipher.setAAD(Buffer.from(`jap-gmail-v1|${officeMailAccount}|${id}|${purpose}`))
  decipher.setAuthTag(Buffer.from(tag, 'base64url'))
  return Buffer.concat([decipher.update(Buffer.from(encrypted, 'base64url')), decipher.final()]).toString('utf8')
}

// The start page uses no-referrer. Some browsers then send Origin: null on its form POST.
// Bind that form to the signed-in JAP session rather than accepting a POST on cookie attributes alone.
export function officeMailStartProof(key: Buffer, sessionId: string, now = Date.now(), purpose: OfficeMailPurpose = 'read') {
  const expires = String(now + 600_000)
  const signature = createHmac('sha256', key).update(`jap-oauth-start-v1|${sessionId}|${expires}|${purpose}`).digest('base64url')
  return `${expires}.${signature}`
}
export function officeMailStartProofValid(value: unknown, key: Buffer, sessionId: string, now = Date.now(), purpose: OfficeMailPurpose = 'read') {
  if (!sessionId || typeof value !== 'string' || !/^\d{13}\.[A-Za-z0-9_-]{43}$/.test(value)) return false
  const expires = Number(value.split('.')[0])
  return expires >= now && expires <= now + 600_000 && sameOAuthValue(value, officeMailStartProof(key, sessionId, expires - 600_000, purpose))
}

// Refresh-token -> access token for one purpose; verifies the granted scope
// is exactly that purpose's scope (read grant can never send and vice versa).
export async function officeMailAccessToken(purpose: OfficeMailPurpose): Promise<string> {
  const config = officeMailOAuthConfig()
  if (!config) throw new Error('Gmail grant configuration incomplete')
  const [[grant]] = await db().query('SELECT encrypted_refresh_token FROM office_gmail_grant WHERE id=?', [officeMailGrantId(purpose)]) as any
  if (!grant) throw new Error(`Gmail ${purpose} consent has not been recorded`)
  const refresh = openOfficeMailToken(grant.encrypted_refresh_token, config.key, config.id, purpose)
  const res = await fetch('https://oauth2.googleapis.com/token', {
    method: 'POST', redirect: 'error', signal: AbortSignal.timeout(12000),
    body: new URLSearchParams({ grant_type: 'refresh_token', client_id: config.id, client_secret: config.secret, refresh_token: refresh, scope: officeMailScopeFor(purpose) }),
  })
  if (!res.ok) throw new Error(`Gmail ${purpose} authorization failed`)
  const token = await res.json() as { access_token?: string, scope?: string, token_type?: string }
  if (!token.access_token || token.token_type?.toLowerCase() !== 'bearer' || token.scope?.trim() !== officeMailScopeFor(purpose))
    throw new Error(`Gmail grant is not exactly ${purpose}`)
  return token.access_token
}
