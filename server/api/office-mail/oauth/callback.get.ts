import { oauthHash, officeMailGrantId, officeMailScopeFor } from '../../../utils/officeMailOAuth'

export default defineEventHandler(async event => {
  oauthNoCache(event)
  const done = (status: string) => sendRedirect(event, `/api/office-mail/oauth/result?status=${status}`, 303)
  const user = await getUser(event)
  if (!user || user.role !== 'office') return done('signin')
  const config = officeMailOAuthConfig()
  if (!config) return done('unavailable')
  const q = getQuery(event)
  const cookie = getCookie(event, officeMailCookie) || ''
  const [state, verifier, purposeRaw] = cookie.split('.')
  const purpose = purposeRaw === 'send' ? 'send' : 'read'
  if (!state || !verifier || !/^[\w-]{43}$/.test(state) || !/^[\w-]{43}$/.test(verifier) || typeof q.state !== 'string' || q.state.length !== 43 || !sameOAuthValue(q.state, state)) return done('expired')
  const sid = getCookie(event, 'jap_sid') || ''
  deleteCookie(event, officeMailCookie, { ...officeMailCookieOptions, maxAge: 0 })
  try {
    const [consumed] = await db().execute('DELETE FROM office_gmail_oauth_state WHERE state_hash=? AND session_hash=? AND user_id=? AND expires_at>=UTC_TIMESTAMP()', [oauthHash(state), oauthHash(sid), user.id]) as any
    if (consumed.affectedRows !== 1) return done('expired')
    if (q.error || typeof q.code !== 'string' || !q.code || q.code.length > 2048) return done('not_connected')
    const exchange = await fetch('https://oauth2.googleapis.com/token', { method: 'POST', redirect: 'error', signal: AbortSignal.timeout(12000), body: new URLSearchParams({ client_id: config.id, client_secret: config.secret, redirect_uri: officeMailRedirect, grant_type: 'authorization_code', code: q.code, code_verifier: verifier }) })
    if (!exchange.ok) return done('not_connected')
    const token = await exchange.json() as { access_token?: string, refresh_token?: string, token_type?: string, scope?: string }
    if (!token.refresh_token || token.refresh_token.length > 2048 || !token.access_token || token.scope?.trim() !== officeMailScopeFor(purpose) || token.token_type?.toLowerCase() !== 'bearer') return done('not_connected')
    const check = await fetch('https://gmail.googleapis.com/gmail/v1/users/me/profile', { headers: { authorization: `Bearer ${token.access_token}` }, redirect: 'error', signal: AbortSignal.timeout(12000) })
    if (!check.ok) return done('not_connected')
    const profile = await check.json() as { emailAddress?: string }
    if (profile.emailAddress?.toLowerCase() !== officeMailAccount) return done('wrong_account')
    const [stored] = await db().execute('INSERT IGNORE INTO office_gmail_grant (id, purpose, encrypted_refresh_token, authorized_by) VALUES (?,?,?,?)', [officeMailGrantId(purpose), purpose, sealOfficeMailToken(token.refresh_token, config.key, config.id, purpose), user.id]) as any
    return done(stored.affectedRows === 1 ? `connected_${purpose}` : 'already_connected')
  } catch { return done('not_connected') }
})
