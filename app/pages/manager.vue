<script setup lang="ts">
// Executive-manager home (role=manager only, enforced by /api/manager/dashboard).
// Read-only summary + links into the existing sections; approval itself stays
// on the request page (existing review flow). Office dashboard is untouched.
import { typeLabel } from '../../shared/letters'
const { locale } = useI18n(); const localePath = useLocalePath()
const ar = computed(() => locale.value === 'ar')
const L = (a: string, e: string) => (ar.value ? a : e)
const { data, error, refresh } = await useFetch<any>('/api/manager/dashboard', { headers: useRequestHeaders(['cookie']), key: 'manager-dashboard', getCachedData: () => undefined })
onMounted(() => { if (error.value || !data.value) refresh() })
const today = new Date().toLocaleDateString('en-GB')
const fmtD = (d: string) => d ? d.slice(8, 10) + '/' + d.slice(5, 7) + '/' + d.slice(0, 4) : '—'
const fmtN = (n: any) => Number(n || 0).toLocaleString('en-US', { maximumFractionDigits: 2 })
const actTxt = (a: string) => ({ approve: L('اعتمد', 'Approved'), reject: L('رفض', 'Rejected'), return: L('أعاد للتعديل', 'Returned') } as any)[a] || a
const actCls = (a: string) => a === 'approve' ? 't-ok' : a === 'reject' ? 't-bad' : 't-warn'
const preview = ref<any>(null); const pvBusy = ref(false); const pvReason = ref(''); const pvMsg = ref('')
async function openPreview(r: any) { pvBusy.value = true; pvMsg.value = ''; try { preview.value = await $fetch<any>('/api/letters/' + r.id) } catch { pvMsg.value = L('تعذر فتح المعاينة', 'Could not open preview') } finally { pvBusy.value = false } }
async function decide(action: string) { if (!preview.value) return; pvBusy.value = true; try { await $fetch('/api/letters/' + preview.value.id + '/review', { method: 'POST', body: { action, reason: pvReason.value || undefined } }); preview.value = null; pvReason.value = ''; await refresh() } catch { pvMsg.value = L('تعذر تنفيذ القرار', 'Could not apply decision') } finally { pvBusy.value = false } }
const kpis = computed(() => [
  { k: 'pending', cls: data.value?.approvals?.pendingCount ? 'warn' : 'ok', icon: 'clipboard-check', label: L('طلبات بانتظار اعتمادك', 'Awaiting your approval'), v: data.value?.approvals?.pendingCount, to: '/requests' },
  { k: 'employees', cls: '', icon: 'users', label: L('إجمالي الموظفين', 'Total employees'), v: data.value?.employees?.total, to: '/employees' },
  { k: 'onLeave', cls: 'ok', icon: 'plane', label: L('في إجازة', 'On leave'), v: data.value?.employees?.onLeave, to: '/employees?status=leave' },
  { k: 'expired', cls: 'bad', icon: 'file-x', label: L('وثائق منتهية', 'Expired documents'), v: data.value?.documents?.expired, to: '/employees?exp=expired' },
  { k: 'exp30', cls: 'warn', icon: 'alarm-clock', label: L('تنتهي خلال 30 يوم', 'Expiring within 30 days'), v: data.value?.documents?.expiring30, to: '/employees?exp=30' }
])
</script>
<template>
  <div>
    <div class="top"><div>
      <h1><UIcon name="i-lucide-briefcase" class="ic" />{{ L('لوحة المدير التنفيذي', 'Executive Manager Dashboard') }}</h1>
      <div class="sub">{{ today }}<template v-if="data?.me"> · {{ data.me.username }}</template> · {{ L('ملخصك الخاص — الاعتماد والتعديل من صفحات الطلبات والأقسام نفسها', 'Your own summary — approvals and edits stay in the request/section pages') }}</div>
    </div></div>

    <div v-if="error" class="card" data-testid="mgr-forbidden">
      {{ L('هذه اللوحة مخصوصة للمدير التنفيذي فقط.', 'This dashboard is for the executive manager only.') }}
      <NuxtLink :to="localePath('/')" class="btn o s" style="margin-inline-start:8px">{{ L('لوحة المكتب', 'Office dashboard') }}</NuxtLink>
    </div>

    <template v-else-if="data">
      <div class="row" style="margin-bottom:16px">
        <div v-for="c in kpis" :key="c.k" class="card kpi c" :class="c.cls" :data-testid="'mgr-kpi-' + c.k" role="link" tabindex="0"
             @click="navigateTo(localePath(c.to))" @keyup.enter="navigateTo(localePath(c.to))">
          <span><UIcon :name="'i-lucide-' + c.icon" class="ic" />{{ c.label }}</span><b>{{ c.v ?? '—' }}</b>
        </div>
      </div>

      <!-- Approval queue: his own inbox, oldest first -->
      <h3><UIcon name="i-lucide-clipboard-check" class="ic" />{{ L('بانتظار اعتمادك', 'Awaiting your approval') }} ({{ data.approvals.pendingCount }})</h3>
      <div class="card" style="padding:0;margin-bottom:22px"><div class="tw"><table>
        <tr><th>{{ L('الموظف', 'Employee') }}</th><th>{{ L('النوع', 'Type') }}</th><th>{{ L('منذ', 'Waiting') }}</th><th /></tr>
        <tr v-for="r in data.approvals.pending" :key="r.id" data-testid="mgr-pending-row" @click="openPreview(r)">
          <td><span class="av">{{ (r.employee_name || '?')[0] }}</span>{{ r.employee_name }} <span class="sub" dir="ltr">{{ r.employee_file_no }}</span></td>
          <td>{{ typeLabel(r.type, locale) }}</td>
          <td><span class="tag" :class="r.waiting_days >= 3 ? 't-bad' : 't-warn'">{{ r.waiting_days }} {{ L('يوم', 'days') }}</span></td>
          <td><button class="btn s" data-testid="mgr-review" :disabled="pvBusy" @click.stop="openPreview(r)">{{ L('معاينة واعتماد', 'Preview & decide') }}</button></td>
        </tr>
        <tr v-if="!data.approvals.pending.length"><td colspan="4" data-testid="mgr-pending-none">{{ L('لا طلبات بانتظار الاعتماد ✓', 'Nothing awaiting approval ✓') }}</td></tr>
      </table></div></div>
      <div class="sub" style="margin-bottom:22px">
        {{ L('مرجعة للمكتب للتعديل', 'Returned to office') }}: <b>{{ data.approvals.returnedCount }}</b> ·
        {{ L('صدر هذا الشهر', 'Issued this month') }}: <b>{{ data.approvals.issuedThisMonth }}</b>
      </div>

      <div v-if="pvMsg" class="err" data-testid="mgr-pv-msg">{{ pvMsg }}</div>
      <div v-if="preview" class="card" data-testid="mgr-preview" style="margin-bottom:22px">
        <div class="row" style="justify-content:space-between;align-items:center">
          <h3 style="margin:0"><UIcon name="i-lucide-eye" class="ic" />{{ typeLabel(preview.type, locale) }} — {{ preview.employee_name }} <span class="sub" dir="ltr">{{ preview.employee_file_no }}</span></h3>
          <button class="btn o s" data-testid="mgr-pv-close" @click="preview = null">{{ L('إغلاق', 'Close') }}</button>
        </div>
        <div class="a4wrap" style="margin-top:14px"><div class="a4" data-testid="mgr-pv-a4">
          <img src="/api/letterhead/top" class="lh" alt="">
          <div class="draftmk">DRAFT / مسودة</div>
          <div class="flow"><div class="ed" :dir="preview.body_dir || 'ltr'"><div class="tiptap" v-html="preview.body_html" /></div></div>
          <img src="/api/letterhead/foot" class="lf" alt="">
        </div></div>
        <div class="row" style="gap:8px;align-items:end;margin-top:14px">
          <button class="btn" data-testid="mgr-pv-approve" :disabled="pvBusy" @click="decide('approve')">{{ L('اعتماد', 'Approve') }}</button>
          <input v-model="pvReason" data-testid="mgr-pv-reason" :placeholder="L('السبب (اختياري)', 'Reason (optional)')" style="min-width:260px">
          <button class="btn o" data-testid="mgr-pv-return" :disabled="pvBusy" @click="decide('return')">{{ L('إرجاع للتعديل', 'Return for edit') }}</button>
          <button class="btn d" data-testid="mgr-pv-reject" :disabled="pvBusy" @click="decide('reject')">{{ L('رفض', 'Reject') }}</button>
          <NuxtLink :to="localePath('/requests/' + preview.id)" class="btn o">{{ L('فتح كامل', 'Open full') }}</NuxtLink>
        </div>
      </div>

      <div class="row" style="align-items:flex-start">
        <!-- Payroll summary: totals only -->
        <div class="card" style="flex:1;min-width:280px" data-testid="mgr-payroll">
          <h3 style="margin-top:0"><UIcon name="i-lucide-wallet" class="ic" />{{ L('المرتبات', 'Payroll') }}<template v-if="data.payroll.month"> — <span dir="ltr">{{ data.payroll.month }}</span></template></h3>
          <template v-if="data.payroll.month">
            <div class="row">
              <div class="kpi"><span>{{ L('الإجمالي', 'Total') }}</span><b dir="ltr">{{ fmtN(data.payroll.totals.all) }}</b></div>
              <div class="kpi"><span>{{ L('عدد الموظفين', 'Employees') }}</span><b>{{ data.payroll.rows }}</b></div>
            </div>
            <div class="sub">
              {{ L('بنك', 'Bank') }}: <b dir="ltr">{{ fmtN(data.payroll.totals.bank) }}</b> ·
              {{ L('بطاقة مسبقة', 'Prepay') }}: <b dir="ltr">{{ fmtN(data.payroll.totals.prepay) }}</b> ·
              {{ L('نقدي', 'Cash') }}: <b dir="ltr">{{ fmtN(data.payroll.totals.cash) }}</b>
            </div>
            <div class="sub" v-if="data.payroll.planned !== null">{{ L('المخطط (الميزانية)', 'Planned (budget)') }}: <b dir="ltr">{{ fmtN(data.payroll.planned) }}</b></div>
            <span class="tag" :class="data.payroll.locked ? 't-ok' : 't-warn'" data-testid="mgr-payroll-state">{{ data.payroll.locked ? L('مقفل', 'Locked') : L('مسودة — غير مقفل', 'Draft — not locked') }}</span>
          </template>
          <div v-else class="sub">{{ L('لا مرتبات بعد', 'No payroll yet') }}</div>
          <div style="margin-top:10px"><NuxtLink :to="localePath('/payroll')" class="btn o s">{{ L('فتح المرتبات', 'Open payroll') }}</NuxtLink></div>
        </div>

        <!-- His own decisions -->
        <div class="card" style="flex:1;min-width:280px" data-testid="mgr-mine">
          <h3 style="margin-top:0"><UIcon name="i-lucide-history" class="ic" />{{ L('قراراتك هذا الشهر', 'Your decisions this month') }}</h3>
          <div class="row">
            <div class="kpi ok"><span>{{ L('اعتمدت', 'Approved') }}</span><b>{{ data.mine.decisionsThisMonth.approve }}</b></div>
            <div class="kpi warn"><span>{{ L('أعدت للتعديل', 'Returned') }}</span><b>{{ data.mine.decisionsThisMonth.return }}</b></div>
            <div class="kpi bad"><span>{{ L('رفضت', 'Rejected') }}</span><b>{{ data.mine.decisionsThisMonth.reject }}</b></div>
          </div>
          <div class="tw"><table>
            <tr v-for="r in data.mine.recent" :key="r.letter_id + r.at" data-testid="mgr-decision-row" @click="navigateTo(localePath('/requests/' + r.letter_id))">
              <td><span class="tag" :class="actCls(r.action)">{{ actTxt(r.action) }}</span></td>
              <td>{{ r.employee_name }} — {{ typeLabel(r.type, locale) }}</td>
              <td dir="ltr">{{ fmtD(String(r.at).slice(0, 10)) }}</td>
            </tr>
            <tr v-if="!data.mine.recent.length"><td colspan="3">{{ L('لا قرارات مسجلة بعد', 'No decisions recorded yet') }}</td></tr>
          </table></div>
        </div>
      </div>

      <!-- Expiring documents: counts only (conservative: no individual detail here) -->
      <h3><UIcon name="i-lucide-radar" class="ic" />{{ L('وثائق منتهية أو تنتهي قريباً', 'Expired / expiring soon') }}</h3>
      <div class="row">
        <div class="card kpi bad" data-testid="mgr-exp-expired" role="link" tabindex="0" @click="navigateTo(localePath('/employees?exp=expired'))"><span>{{ L('منتهية', 'Expired') }}</span><b>{{ data.documents.expired }}</b></div>
        <div class="card kpi warn" data-testid="mgr-exp-30" role="link" tabindex="0" @click="navigateTo(localePath('/employees?exp=30'))"><span>{{ L('تنتهي خلال 30 يوم', 'Within 30 days') }}</span><b>{{ data.documents.expiring30 }}</b></div>
        <div class="card kpi" data-testid="mgr-exp-60" role="link" tabindex="0" @click="navigateTo(localePath('/employees?exp=60'))"><span>{{ L('تنتهي خلال 60 يوم', 'Within 60 days') }}</span><b>{{ data.documents.expiring60 }}</b></div>
        <div class="card kpi" data-testid="mgr-exp-90" role="link" tabindex="0" @click="navigateTo(localePath('/employees?exp=90'))"><span>{{ L('تنتهي خلال 90 يوم', 'Within 90 days') }}</span><b>{{ data.documents.expiring90 }}</b></div>
      </div>
    </template>
  </div>
</template>
