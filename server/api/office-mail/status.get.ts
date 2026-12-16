// Connection status for the office-mail page (office only). Booleans only —
// never tokens or secrets.
import { officeMailAccount, officeMailOAuthConfig, officeMailRedirect } from '../../utils/officeMailOAuth'
import { INTAKE_MAILBOX, intakeImapConfig, mailFileEnabled, mailReadEnabled, mailSendEnabled } from '../../../shared/mailPipeline'
import { officeMailSource } from '../../utils/officeMailPipeline'
import { privateStorageConfigured } from '../../utils/privateFiles'

export default defineEventHandler(async (event) => {
  await requireUser(event, 'office')
  const [grants] = await db().query('SELECT id, purpose, authorized_by, created_at FROM office_gmail_grant ORDER BY id').catch(() => [[]]) as any
  const byId = Object.fromEntries((grants || []).map((g: any) => [Number(g.id), g]))
  const [[review]] = await db().query("SELECT COUNT(*) n FROM office_mail_attachments WHERE status='review'").catch(() => [[{ n: 0 }]]) as any
  return {
    account: officeMailAccount,
    intake_account: intakeImapConfig(process.env)?.user || INTAKE_MAILBOX,
    intake_imap_configured: !!intakeImapConfig(process.env),
    mail_source: officeMailSource(),
    redirect_uri: officeMailRedirect,
    oauth_configured: !!officeMailOAuthConfig(),
    read_grant: !!byId[1],
    send_grant: !!byId[2],
    read_enabled: mailReadEnabled(process.env),
    file_enabled: mailFileEnabled(process.env),
    send_enabled: mailSendEnabled(process.env),
    private_storage: privateStorageConfigured(),
    cutoff_set: !!(process.env.JAP_OFFICE_MAIL_START_UTC || process.env.OFFICE_MAIL_START_UTC),
    review_count: Number(review?.n || 0),
  }
})
