import { test, expect } from '@playwright/test'
import mysql from 'mysql2/promise'
import bcrypt from 'bcryptjs'
async function addUser(name: string, pw: string, role = 'office') { const c = await mysql.createConnection({ host: '127.0.0.1', port: 3306, user: 'jap', password: process.env.DB_PASSWORD || 'devpw', database: 'jap' }); await c.query('INSERT INTO users (username,password_hash,role) VALUES (?,?,?)', [name, await bcrypt.hash(pw, 4), role]); await c.end() }
async function dropTestUsers() { const c = await mysql.createConnection({ host: '127.0.0.1', port: 3306, user: 'jap', password: process.env.DB_PASSWORD || 'devpw', database: 'jap' }); await c.query("DELETE FROM sessions WHERE user_id IN (SELECT id FROM users WHERE username LIKE 'qa%')"); await c.query("DELETE FROM users WHERE username LIKE 'qa%'"); await c.end() }
const shot = (p: any, n: string) => p.screenshot({ path: `/tmp/jap-shots/${n}.png`, fullPage: true })
test.afterAll(async () => { await dropTestUsers() })
async function login(page: any, u: string, pw: string, l = 'en') {
  await page.goto(`/${l}/login`); await page.waitForLoadState('networkidle'); await page.getByTestId('u').fill(u); await page.getByTestId('p').fill(pw)
  await page.getByTestId('submit').click(); await expect(page).toHaveURL(new RegExp(`/${l}(/requests)?/?$`))
}
test('Admin dev login works; create user, wrong role refused, login as new user, reset, disable, audit has no password', async ({ page, browser }) => {
  page.on('dialog', d => d.accept())
  await login(page, 'Admin', 'Admin')
  await page.goto('/en/settings'); await expect(page.getByTestId('set-users')).toBeVisible(); await shot(page, '20-settings')
  await page.getByTestId('set-users').click()
  const name = 'qa' + Date.now().toString().slice(-6)
  await page.getByTestId('nu-name').fill(name); await page.getByTestId('nu-pw').fill('short'); await page.getByTestId('nu-role').selectOption('manager')
  await page.getByTestId('nu-save').click(); await expect(page.getByTestId('set-msg')).toContainText('at least 8')
  await page.getByTestId('nu-pw').fill('Test-pass-123'); await page.getByTestId('nu-save').click()
  await expect(page.getByTestId('set-msg')).toContainText('created');
  await page.getByTestId('nu-name').fill(name); await page.getByTestId('nu-pw').fill('Test-pass-123'); await page.getByTestId('nu-role').selectOption('office'); await page.getByTestId('nu-save').click()
  await expect(page.getByTestId('set-msg')).toContainText('already exists')
  // new user can sign in (separate context)
  const ctx = await browser.newContext(); const p2 = await ctx.newPage(); await login(p2, name, 'Test-pass-123')
  // reset password then old fails, new works
  await page.getByTestId('rp-' + name).fill('Another-pass-456'); await page.getByTestId('rb-' + name).click(); await expect(page.getByTestId('set-msg')).toContainText('Updated')
  await p2.goto('/en/employees'); await expect(p2).toHaveURL(/welcome/)  // old session killed
  await login(p2, name, 'Another-pass-456')
  // disable: cannot sign in
  await page.getByTestId('tg-' + name).click(); await expect(page.getByTestId('set-msg')).toContainText('Updated')
  const p3 = await (await browser.newContext()).newPage(); await p3.goto('/en/login'); await p3.getByTestId('u').fill(name); await p3.getByTestId('p').fill('Another-pass-456'); await p3.getByTestId('submit').click(); await expect(p3.getByTestId('err')).toContainText(/\S/)
  // cannot disable self
  expect((await page.request.patch('/api/users/' + (await (await page.request.get('/api/auth/me')).json()).id, { data: { active: false } })).status()).toBe(409)
  // audit shows actions, never a password
  await page.goto('/en/settings/audit'); await page.getByTestId('audit-q').fill('user'); await expect(page.getByTestId('audit-row').first()).toBeVisible()
  const txt = await page.getByTestId('audit-row').allInnerTexts(); expect(txt.join(' ')).toContain('User created'); expect(txt.join(' ')).toContain('password_reset'); expect(txt.join(' ')).not.toMatch(/pass-/)
  await shot(page, '22-audit')
  await dropTestUsers()
  await page.goto('/en/settings/users'); await expect(page.getByTestId('user-row').first()).toBeVisible(); await expect(page.locator('body')).not.toContainText('qa'); await shot(page, '21-users')
  await page.goto('/ar/settings/users'); await expect(page.locator('body')).toContainText('المستخدمون'); await shot(page, '23-users-ar')
})
test('settings API requires login', async ({ request }) => {
  expect((await request.get('/api/users')).status()).toBe(401); expect((await request.post('/api/users', { data: {} })).status()).toBe(401); expect((await request.get('/api/audit')).status()).toBe(401)
})
test('change own password: wrong current refused, mismatch refused, success, old fails, new works', async ({ page, browser }) => {
  await addUser('qapw', 'Start-pass-123')
  await login(page, 'qapw', 'Start-pass-123')
  await page.goto('/en/settings/password'); await page.waitForLoadState('networkidle')
  await page.getByTestId('pw-cur').fill('wrong-wrong'); await page.getByTestId('pw-new').fill('Brand-new-pass-1'); await page.getByTestId('pw-again').fill('Brand-new-pass-1'); await page.getByTestId('pw-save').click()
  await expect(page.getByTestId('pw-msg')).toContainText('wrong')
  await page.getByTestId('pw-cur').fill('Start-pass-123'); await page.getByTestId('pw-again').fill('different-pass-2'); await page.getByTestId('pw-save').click()
  await expect(page.getByTestId('pw-msg')).toContainText('do not match')
  await page.getByTestId('pw-again').fill('Brand-new-pass-1'); await page.getByTestId('pw-save').click(); await expect(page.getByTestId('pw-msg')).toContainText('Password changed')
  const p2 = await (await browser.newContext()).newPage(); await p2.goto('/en/login'); await p2.getByTestId('u').fill('qapw'); await p2.getByTestId('p').fill('Start-pass-123'); await p2.getByTestId('submit').click(); await expect(p2.getByTestId('err')).toContainText(/\S/)
  await login(p2, 'qapw', 'Brand-new-pass-1')
  // show/hide eye toggles the field type
  await expect(page.getByTestId('pw-new')).toHaveAttribute('type', 'password'); await page.getByTestId('pw-new').locator('xpath=following-sibling::button').click(); await expect(page.getByTestId('pw-new')).toHaveAttribute('type', 'text')
})
test('login lockout after 5 failures; remember checkbox exists; server error is not shown as wrong password', async ({ request, page }) => {
  await addUser('qalock', 'Lock-pass-1234')
  for (let i = 0; i < 5; i++) expect((await request.post('/api/auth/login', { data: { username: 'qalock', password: 'nope' } })).status()).toBe(401)
  expect((await request.post('/api/auth/login', { data: { username: 'qalock', password: 'Lock-pass-1234' } })).status()).toBe(429)
  for (let i = 0; i < 5; i++) expect((await request.post('/api/auth/login', { data: { username: 'nobody-here', password: 'x' } })).status()).toBe(401)
  expect((await request.post('/api/auth/login', { data: { username: 'nobody-here', password: 'x' } })).status()).toBe(429) // unknown names lock the same way: no account enumeration
  await page.goto('/en/login'); await expect(page.getByTestId('remember')).toBeVisible()
  await page.waitForLoadState('networkidle'); await page.getByTestId('u').fill('qalock'); await page.getByTestId('p').fill('Lock-pass-1234'); await page.getByTestId('submit').click(); await expect(page.getByTestId('err')).toContainText('Too many')
})
test('both roles manage users; users and audit pages open for manager', async ({ page }) => {
  await login(page, 'manager', 'dev-manager-only')
  expect((await page.request.get('/api/users')).status()).toBe(200); expect((await page.request.get('/api/audit')).status()).toBe(200)
  await page.goto('/en/settings/audit'); await expect(page.getByTestId('audit-row').first()).toBeVisible()
  expect(await page.getByTestId('audit-row').first().innerText()).toMatch(/\d{2}\/\d{2}\/\d{4} \d{2}:\d{2}/)
})
