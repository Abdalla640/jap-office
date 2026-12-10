# Office email intake, read-only

This build does not connect a mailbox by itself. It has no IMAP or App Password path. No permit URL is opened, no email is sent, and no employee is created from a permit approval email. Approvals are listed as pending, duplicate, or needing review. The medical rule covers the observed Dubai Health `Medical Certificate Issuance` format only. It checks that the case identifies one employee by exact normalized passport and full name, and that the name in the email agrees. The office-only record is a rendered image of the incoming email, not the certificate. Other event types must be defined before adding rules.

## Upgrade

1. Prepare Node and install application dependencies. For medical evidence, the deployment needs Poppler (`pdftotext`) and Chromium (`PDF_CHROME_PATH`), already listed in `nixpacks.toml`.
2. Stop the old process. Run `node scripts/migrate.mjs` with the existing production database's `DB_HOST`, `DB_PORT`, `DB_USER`, `DB_PASSWORD`, and `DB_NAME`. Do not reset or seed the database. Start the new build only after migration succeeds.
3. Before enabling email intake, the authorized office host must seed the four previously recorded permits. Set `JAP_EXISTING_PERMITS_JSON` privately for the migration process to an array of `[application number string, file number string, passport number string]` entries. Migration validates each employee file and passport, refuses conflicting records, and logs only the mapping count. No real mappings are included in this archive. Remove the migration-only input from the environment when done.
4. Keep email intake disabled until explicitly approved and a secure authorization route has been set up. This build does not implement the OAuth consent callback or collect credentials. To enable after approval, inject `GMAIL_CLIENT_ID`, `GMAIL_CLIENT_SECRET`, and `GMAIL_REFRESH_TOKEN` from the authorized host's secret storage. The grant must use exactly `https://www.googleapis.com/auth/gmail.readonly` and belong to `office@japalace.com`. Set `OFFICE_MAIL_START_UTC` to the agreed cutoff in UTC (`YYYY-MM-DDTHH:mm:ssZ`). No earlier mail is processed. Do not use `JAP_DEV` in production.
5. Test using synthetic inputs before activation. With approval for the live connection, verify the worker starts in the intended mailbox (initial check after one minute, then every 15 minutes). Do not open real permit links as a test. Gmail can read only; the application never sends or changes mail.

## Checks

`node --experimental-strip-types --test tests/office-mail-rules.test.mjs` (Node 22). The ZIP excludes credentials, real fixtures, screenshots and databases.
