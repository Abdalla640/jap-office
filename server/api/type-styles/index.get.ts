export default defineEventHandler(async (event) => {
  await requireUser(event)
  const [rows] = await db().query('SELECT type, font_size AS size, font_family AS family FROM type_styles') as any
  return Object.fromEntries(rows.map((r: any) => [r.type, { size: r.size === null ? 14.5 : Number(r.size), family: r.family }]))
})
