// The assistant feature has been retired. Keep the endpoint inert before doing any I/O.
export default defineEventHandler(event => {
  setHeader(event, 'cache-control', 'no-store')
  throw createError({ statusCode: 410, statusMessage: 'Assistant disabled' })
})
