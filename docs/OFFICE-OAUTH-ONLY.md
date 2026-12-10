# JAP Office: OAuth consent only

This overlay is based on batch45. It adds the authorization start, callback and result pages and two database tables. It does not add batch46 medical filing, permit link handling, or any Gmail reader. Keep IMAP settings unset. This deployment does not authorize starting regular mailbox reads.

Exact authorized redirect URI for the Google Web application client:

`https://jap-office-production.up.railway.app/api/office-mail/oauth/callback`

Start URL for the user, while signed into JAP as office:

`https://jap-office-production.up.railway.app/api/office-mail/oauth/start`

## Deploy and enable separately

1. Confirm the host is on batch45 or newer before using this overlay. Overlay the five server files only. Apply `db/office-oauth-only.sql` and add its two CREATE TABLE statements to the owning schema/migration if the host is on a newer baseline. Never replace a newer migration with the batch45 copy. Build first, stop the old process, run migration against the existing database, then start. No reset/seed.
2. Before config, verify an office user's start page says authorization is not ready, and callback without a session returns a generic sign-in result with no secrets. Do not attempt the Google exchange while unconfigured.
3. Before enabling, confirm the proxy/CDN/HTTP logs can omit or redact callback query strings. They carry a short-lived one-use authorization code. Application handlers do not log codes, access tokens or refresh tokens. If infrastructure logs cannot redact the query, resolve that before enabling. Confirm access to the grant table is limited to database operators and the app.
4. Store `GMAIL_CLIENT_ID`, `GMAIL_CLIENT_SECRET`, and `JAP_GMAIL_OAUTH_KEY` in protected host variables, never in source or chat. The encryption key must be 32 random bytes in hex (64 hex chars); generate and retain it directly in the host's secure store. Use the final redirect URI above. Share Client ID as needed; do not share Client Secret in chat. No user copying of tokens is required. Existing grants are never overwritten by POST/start or callback. Do not lose or rotate the encryption key without planning reauthorization.
5. Once the owner approves and the host confirms deployment/config, the office user opens the start URL in Safari or Chrome in the same browser as their JAP session and chooses the office Gmail account. Google may ask for a security check. The flow asks for exactly `gmail.readonly`; verifies the returned scope and Google's account profile, then encrypts the refresh token in `office_gmail_grant`. No mailbox content is read. Adding a mail reader is a later deployment and separately approved configuration. To disconnect, revoke the JAP grant in Google Account and remove the single encrypted grant row through the authorized operator after confirmation.
