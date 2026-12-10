// Dev/test only: run the permit importer on a local PDF path (what the mailbox reader does for an email attachment).
import { readFile } from 'node:fs/promises'
export default defineEventHandler(async (event) => {
  if (!process.env.JAP_DEV) throw createError({ statusCode: 404 })
  const u = await requireUser(event, 'office')
  const b = await readBody(event)
  return await importPermitPdf(await readFile(String(b.path)), String(b.ref || b.path), { userId: u.id })
})
