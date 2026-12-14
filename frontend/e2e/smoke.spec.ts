import { expect, test } from '@playwright/test'

const ADMIN_EMAIL = process.env.E2E_ADMIN_EMAIL ?? 'e2e-admin@local.test'
const ADMIN_PASSWORD = process.env.E2E_ADMIN_PASSWORD ?? 'E2e-Test-Pass-123!'

test.describe('public site (seeded stack)', () => {
  test('home renders seeded profile content', async ({ page }) => {
    await page.goto('/')
    const h1 = page.locator('h1.pf-h1')
    await expect(h1).toBeVisible()
    await expect(h1).not.toHaveText('')
    // Nav exposes at least the core sections.
    for (const label of ['Projects', 'Skills']) {
      await expect(page.getByRole('link', { name: new RegExp(label, 'i') }).first()).toBeVisible()
    }
  })

  test('projects list navigates to a detail page', async ({ page }) => {
    await page.goto('/projects')
    const firstCard = page.locator('a[href*="/projects/"]').filter({ hasText: /.+/ }).first()
    await expect(firstCard).toBeVisible({ timeout: 15_000 })
    const title = (await firstCard.textContent())?.trim() ?? ''
    await firstCard.click()
    await expect(page).toHaveURL(/\/projects\/[^/?#]+/)
    await expect(page.locator('h1').first()).toBeVisible()
    if (title) {
      // Detail heading should reference the same project by name or slug fragment.
      await expect(page.locator('h1').first()).toContainText(title.split(/\s+/)[0], { ignoreCase: true })
    }
  })

  test('JD match form submits and renders a score', async ({ page }) => {
    await page.goto('/jd-match')
    await page.fill('#hrName', 'E2E Tester')
    await page.fill('#hrEmail', 'e2e.tester@local.test')
    await page.fill('#company', 'Local Test Co')
    await page.fill('#roleTitle', 'Backend Engineer')
    await page.fill('#jd', 'We require strong Python, Docker and Kubernetes experience for this role.')
    await page.locator('button[type="submit"].pf-btn-primary').click()
    const score = page.locator('.pf-score')
    await expect(score).toBeVisible({ timeout: 30_000 })
    await expect(score).toContainText('%')
  })
})

test.describe('admin auth', () => {
  test('rejects bad credentials then accepts valid ones', async ({ page }) => {
    await page.goto('/admin/login')
    await page.fill('#email', ADMIN_EMAIL)
    await page.fill('#password', 'definitely-wrong-password')
    await page.getByRole('button', { name: /^login$/i }).click()
    const errorBox = page.locator('[class*="destructive"]').first()
    await expect(errorBox).toBeVisible({ timeout: 15_000 })
    await expect(errorBox).not.toHaveText('')

    await page.fill('#password', ADMIN_PASSWORD)
    await page.getByRole('button', { name: /^login$/i }).click()
    await expect(page).toHaveURL(/\/admin\/dashboard/, { timeout: 20_000 })
    await expect(page.getByRole('heading', { level: 1 })).toContainText('Dashboard', { ignoreCase: true })
  })
})