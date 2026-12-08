// Letterhead images: the approved ones in /public are the default. A replacement uploaded in Settings is stored in the database; reset removes it.
export async function customLetterheads(): Promise<{ top?: string, foot?: string }> {
  const [rows] = await db().query('SELECT kind,mime,data FROM letterhead_images') as any
  const o: any = {}
  for (const r of rows) o[r.kind] = `data:${r.mime};base64,` + Buffer.from(r.data).toString('base64')
  return o
}
