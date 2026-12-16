// Salary archive original files: metadata list + counts (no blobs). Office and manager.
export default defineEventHandler(async (event) => {
  await requireUser(event)
  await ensurePayrollArchiveTable()
  const [files] = await db().query(
    'SELECT id,month,channel,status,filename,mime,size,sha256,email_date,note,created_at FROM payroll_archive_files ORDER BY month DESC, status, channel, filename') as any
  const months = [...new Set(files.map((f: any) => String(f.month)))]
  const by = (s: string) => files.filter((f: any) => f.status === s).length
  return {
    files,
    summary: {
      files: files.length, months: months.length,
      final: by('final'), superseded: by('superseded'), support: by('support'),
      bytes: files.reduce((a: number, f: any) => a + Number(f.size || 0), 0),
    },
  }
})
