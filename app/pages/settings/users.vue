<script setup lang="ts">
const { t } = useI18n()
const { data, refresh } = await useFetch<any>('/api/users', { headers: useRequestHeaders(['cookie']) })
const { data: me } = useNuxtData('me')
const f = reactive({ username: '', role: '', password: '' }); const msg = ref(''); const errs = ref(false)
const reset = reactive<Record<number, string>>({})
async function create() {
  msg.value = ''; errs.value = false
  try { await $fetch('/api/users', { method: 'POST', body: f }); f.username = ''; f.password = ''; f.role = ''; msg.value = t('set.created'); await refresh() }
  catch (e: any) { errs.value = true; msg.value = e?.statusCode === 409 ? t('set.exists') : t('set.invalid') }
}
async function patch(id: number, body: any) {
  msg.value = ''
  try { await $fetch(`/api/users/${id}`, { method: 'PATCH', body }); await refresh(); msg.value = t('set.updated') }
  catch (e: any) { msg.value = e?.statusCode === 409 ? t('set.self') : t('set.invalid') }
}
async function doReset(id: number) { if (!confirm(t('set.confirmReset'))) return; await patch(id, { password: reset[id] }); reset[id] = '' }
async function toggle(u: any) { if (!confirm(u.active ? t('set.confirmDisable') : t('set.confirmEnable'))) return; await patch(u.id, { active: !u.active }) }
</script>
<template>
  <div><div class="top"><div><h1><UIcon name="i-lucide-user-cog" class="ic" />{{ t('set.users') }}</h1><div class="sub">{{ t('set.pwNote') }}</div></div></div>
    <div class="card" style="margin-bottom:16px;max-width:520px">
      <h3>{{ t('set.newUser') }}</h3>
      <label>{{ t('login.username') }}</label><input v-model="f.username" data-testid="nu-name" autocomplete="off">
      <label>{{ t('set.role') }}</label>
      <select v-model="f.role" data-testid="nu-role"><option value="" disabled>—</option><option value="office">{{ t('set.office') }}</option><option value="manager">{{ t('set.manager') }}</option></select>
      <label>{{ t('login.password') }}</label><PwInput v-model="f.password" data-testid="nu-pw" autocomplete="new-password" />
      <div class="row" style="margin-top:12px"><button class="btn" data-testid="nu-save" @click="create"><UIcon name="i-lucide-user-plus" class="ic" />{{ t('form.save') }}</button></div>
      <div v-if="msg" :style="{ color: errs ? '#B3392F' : '#2E7D5B', marginTop: '8px' }" data-testid="set-msg">{{ msg }}</div>
    </div>
    <div class="card" style="padding:0"><div class="tw"><table>
      <tr><th>{{ t('login.username') }}</th><th>{{ t('set.role') }}</th><th>{{ t('emp.status') }}</th><th /></tr>
      <tr v-for="u in data" :key="u.id" data-testid="user-row">
        <td>{{ u.username }}</td>
        <td><select :value="u.role" :disabled="u.id === me?.id" style="width:auto" @change="patch(u.id, { role: ($event.target as HTMLSelectElement).value })"><option value="office">{{ t('set.office') }}</option><option value="manager">{{ t('set.manager') }}</option></select></td>
        <td><span class="tag" :class="u.active ? 't-ok' : 't-gray'">{{ u.active ? t('set.active') : t('set.disabled') }}</span></td>
        <td><div class="row" style="flex-wrap:nowrap"><PwInput v-model="reset[u.id]" :placeholder="t('set.newPw')" style="width:150px" autocomplete="new-password" :data-testid="'rp-' + u.username" /><button class="btn o s" :disabled="!reset[u.id]" :data-testid="'rb-' + u.username" @click="doReset(u.id)">{{ t('set.reset') }}</button>
          <button v-if="u.id !== me?.id" class="btn d s" :data-testid="'tg-' + u.username" @click="toggle(u)">{{ u.active ? t('set.disable') : t('set.enable') }}</button></div></td>
      </tr>
    </table></div></div>
  </div>
</template>
