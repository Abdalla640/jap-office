// Intake mailbox reader: Gmail forwards a copy of new office mail to
// intake@codeixi.com (original kept in office@japalace.com); the site polls
// that box over IMAP/TLS and feeds the same office-mail pipeline as Gmail.
// Read-only by construction: no delete, no flag changes, BODY.PEEK fetch.
// The password comes from the host environment only and is never logged.
import { ImapFlow } from 'imapflow'
import { intakeImapConfig } from '../../shared/mailPipeline'

export type IntakeMessage = {
  // Stable per-message id stored in office_mail_intake.gmail_message_id
  // (column name is historical): "imap:<uidvalidity>:<uid>".
  sourceId: string
  // Dedupe identity: Message-ID when present (survives UIDVALIDITY resets
  // and mailbox moves), else the IMAP uid identity above.
  dedupeId: string
  received: Date
  raw: Buffer | null // null when the message is over the size cap
  oversize: boolean
}

const MAX_RAW_BYTES = 35_000_000
const MAX_PER_POLL = 100

export function intakeImapReady() {
  return !!intakeImapConfig(process.env)
}

// Calls `handle` for each unseen message at/after `cutoff` (oldest first,
// capped per poll; the rest wait for the next poll). `isSeen(dedupeId)`
// lets the pipeline skip already-recorded mail before downloading bodies.
export async function pollIntakeImap(
  cutoff: Date,
  isSeen: (dedupeId: string) => Promise<boolean>,
  handle: (msg: IntakeMessage) => Promise<void>,
) {
  const cfg = intakeImapConfig(process.env)
  if (!cfg) return { skipped: true, handled: 0 }
  const client = new ImapFlow({
    host: cfg.host,
    port: cfg.port,
    secure: true, // TLS always: the password never crosses in clear text
    auth: { user: cfg.user, pass: process.env.JAP_INTAKE_IMAP_PASSWORD! },
    logger: false,
    disableAutoIdle: true,
    connectionTimeout: 20_000,
    greetingTimeout: 15_000,
    socketTimeout: 60_000,
  })
  let handled = 0
  await client.connect()
  try {
    const lock = await client.getMailboxLock(cfg.mailbox, { readOnly: true })
    try {
      const uidValidity = String(client.mailbox && typeof client.mailbox === 'object'
        ? (client.mailbox as any).uidValidity ?? '' : '')
      // SINCE is day-granular in IMAP; the exact cutoff is enforced below
      // on internalDate, so search from the cutoff day (UTC) minus a day
      // of timezone slack and filter precisely.
      const since = new Date(cutoff.getTime() - 24 * 3600 * 1000)
      const uids = await client.search({ since }, { uid: true })
      if (!uids || !uids.length) return { skipped: false, handled }
      for (const uid of uids) {
        if (handled >= MAX_PER_POLL) break
        const meta = await client.fetchOne(String(uid),
          { uid: true, internalDate: true, size: true, envelope: true }, { uid: true })
        if (!meta) continue
        const received = meta.internalDate ? new Date(meta.internalDate) : new Date()
        if (!Number.isFinite(received.getTime()) || received.getTime() < cutoff.getTime()) continue
        const sourceId = `imap:${uidValidity}:${uid}`
        const messageId = (meta.envelope?.messageId || '').trim().toLowerCase()
        const dedupeId = messageId ? `mid:${messageId}` : sourceId
        if (await isSeen(dedupeId)) continue
        if ((meta.size || 0) > MAX_RAW_BYTES) {
          await handle({ sourceId, dedupeId, received, raw: null, oversize: true })
          handled++
          continue
        }
        const full = await client.fetchOne(String(uid), { uid: true, source: true }, { uid: true })
        if (!full || !full.source?.length) continue
        await handle({ sourceId, dedupeId, received, raw: full.source, oversize: false })
        handled++
      }
    } finally { lock.release() }
  } finally {
    await client.logout().catch(() => client.close())
  }
  return { skipped: false, handled }
}
