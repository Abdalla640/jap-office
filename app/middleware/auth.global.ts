export default defineNuxtRouteMiddleware(async (to) => {
  const localePath = useLocalePath()
  if (to.path.endsWith('/login') || to.path.endsWith('/welcome') || /\/verify\/?$/.test(to.path)) return
  const cached = useNuxtData('me')
  if (import.meta.client && cached.data.value) return
  const me = await $fetch('/api/auth/me', { headers: useRequestHeaders(['cookie']) }).catch(() => null)
  if (!me) { cached.data.value = null; return navigateTo(localePath('/welcome')) }
  cached.data.value = me
})
