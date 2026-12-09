export default defineNuxtRouteMiddleware(async (to) => {
  const localePath = useLocalePath()
  if (to.path.endsWith('/login') || to.path.endsWith('/welcome') || /\/verify\/?$/.test(to.path)) return
  const me = await $fetch('/api/auth/me', { headers: useRequestHeaders(['cookie']) }).catch(() => null)
  if (!me) return navigateTo(localePath('/welcome'))
})
