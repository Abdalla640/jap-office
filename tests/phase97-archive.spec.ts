import { test, expect } from '@playwright/test'
import mysql from 'mysql2/promise'
const sql = async (q: string, a: any[] = []) => { const c = await mysql.createConnection({ host: '127.0.0.1', port: 3306, user: 'jap', password: process.env.DB_PASSWORD || 'devpw', database: 'jap' }); const [r] = await c.query(q, a) as any; await c.end(); return r }
async function login(page: any) { await page.goto('/en/login'); await page.waitForLoadState('networkidle'); await page.getByTestId('u').fill('office'); await page.getByTestId('p').fill('dev-office-only'); await page.getByTestId('submit').click(); await expect(page).toHaveURL(/\/en\/?$/) }
test('residence cancellation: issuing the cancel form removes the employee from the lists; restore button brings him back', async ({ page }) => {
  await login(page)
  const r = await page.request.post('/api/letters', { data: { type: 'cancel', employee: 'T1017', extra: { cdate: '2026-12-08', salary: '3000', ticket: '1', sector: 'DUBAI' } } })
  expect(r.ok()).toBeTruthy(); const { id } = await r.json()
  expect((await page.request.post(`/api/letters/${id}/issue`)).ok()).toBeTruthy()
  expect((await sql("SELECT status s, DATE_FORMAT(cancelled_on,'%Y-%m-%d') c FROM employees WHERE file_no='T1017'"))[0]).toEqual({ s: 'ended', c: '2026-12-08' })
  const ended = await (await page.request.get('/api/employees?status=ended&q=T1017')).json(); expect(ended.rows.length).toBe(1)
  const act = await (await page.request.get('/api/employees?status=active&q=T1017')).json(); expect(act.rows.length).toBe(0)
  await page.goto('/en/employees/T1017'); await page.waitForLoadState('networkidle'); await expect(page.getByTestId('restore')).toBeVisible()
  await page.screenshot({ path: '/tmp/jap-shots/127-restore.png', fullPage: true })
  await page.getByTestId('restore').click(); await expect(page.getByTestId('restore')).toHaveCount(0)
  expect((await sql("SELECT status s, cancelled_on c FROM employees WHERE file_no='T1017'"))[0]).toEqual({ s: 'active', c: null })
  expect((await sql("SELECT COUNT(*) n FROM audit_log WHERE action='employee_restore'"))[0].n).toBeGreaterThanOrEqual(1)
})
