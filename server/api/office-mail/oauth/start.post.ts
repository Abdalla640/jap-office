import { oauthHash, officeMailGrantId, officeMailScopeFor, officeMailStartProofValid } from '../../../utils/officeMailOAuth'

export default defineEventHandler(async event => {
  oauthNoCache(event)
  const user = await requireUser(event, 'office')
  const origin = getHeader(event, 'origin')
  if ((origin && origin !== 'null' && origin !== officeMailOrigin) || getHeader(event, 'sec-fetch-site') === 'cross-site') throw createError({ statusCode: 403 })
  const config = officeMailOAuthConfig()
  if (!config) throw createError({ statusCode: 503, statusMessage: 'gmail_oauth_not_configured' })
  const purpose = getQuery(event).purpose === 'send' ? 'send' : 'read'
  const sid = getCookie(event, 'jap_sid') || ''
  const body = await readBody(event)
  if (!officeMailStartProofValid(body?.proof, config.key, sid, Date.now(), purpose)) throw createError({ statusCode: 403, statusMessage: 'gmail_oauth_start_form_invalid' })
  const [[existing]] = await db().query('SELECT 1 FROM office_gmail_grant WHERE id=?', [officeMailGrantId(purpose)]) as any
  if (existing) throw createError({ statusCode: 409, statusMessage: 'gmail_already_connected' })
  const state = oauthRandom(), verifier = oauthRandom()
  await db().execute("DELETE FROM office_gmail_oauth_state WHERE expires_at < UTC_TIMESTAMP() OR session_hash=?", [oauthHash(sid)])
  await db().execute('INSERT INTO office_gmail_oauth_state (state_hash,session_hash,user_id,expires_at) VALUES (?,?,?,UTC_TIMESTAMP() + INTERVAL 10 MINUTE)', [oauthHash(state), oauthHash(sid), user.id])
  setCookie(event, officeMailCookie, `${state}.${verifier}.${purpose}`, officeMailCookieOptions)
  const auth = new URL('https://accounts.google.com/o/oauth2/v2/auth')
  auth.search = new URLSearchParams({ client_id: config.id, redirect_uri: officeMailRedirect, response_type: 'code', scope: officeMailScopeFor(purpose), access_type: 'offline', prompt: 'consent', login_hint: officeMailAccount, state, code_challenge: oauthHash(verifier), code_challenge_method: 'S256' }).toString()
  return sendRedirect(event, auth.toString(), 303)
})
