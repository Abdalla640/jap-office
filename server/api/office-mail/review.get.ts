// Office-mail review queue: attachments the matching gate would not file
// automatically (uncertain employee/kind). Office role only — filing from
// here is a human decision, audited in review/[id].post.ts.
export default defineEventHandler(async (event) => {
  await requireUser(event, 'office')
  const [rows] = await db().query(
    `SELECT a.id, a.original_name, a.mime, a.size_bytes, a.kind, a.review_reason,
            a.match_evidence, a.created_at, i.from_email, i.subject, i.received_at
       FROM office_mail_attachments a
       JOIN office_mail_intake i ON i.id = a.intake_id
      WHERE a.status='review'
      ORDER BY a.id DESC LIMIT 200`).catch(() => [[]]) as any
  const [[c]] = await db().query(
    `SELECT COUNT(*) n FROM office_mail_attachments WHERE status='review'`).catch(() => [[{ n: 0 }]]) as any
  return { count: Number(c?.n || 0), items: rows }
})
