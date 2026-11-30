import { test, expect } from '@playwright/test'

for (const width of [1440, 390]) {
  for (const screen of ['social-login', 'social-signup']) {
    test('social buttons support keyboard and mobile without hosted requests: ' + screen + '/' + width, async ({ page }) => {
      const authRequests = []
      page.on('request', r => { if (/supabase|\/auth\/v1/.test(r.url())) authRequests.push(r.method()) })
      await page.setViewportSize({ width, height: 1000 })
      await page.goto('/browser/account-demo.html?screen=' + screen)
      const group = page.getByRole('group', { name: 'Continue with a social account' })
      for (const provider of ['Google', 'Discord', 'GitHub']) {
        const button = group.getByRole('button', { name: 'Continue with ' + provider })
        await expect(button).toBeVisible()
        expect((await button.boundingBox()).height).toBeGreaterThanOrEqual(44)
      }
      await page.keyboard.press('Tab'); await page.keyboard.press('Tab')
      await expect(group.getByRole('button', { name: 'Continue with Google' })).toBeFocused()
      await page.keyboard.press('Enter')
      await expect(page.getByRole('alert')).toContainText('could not reach the account service')
      await expect(page.getByRole('alert')).toBeFocused()
      await expect(page.getByLabel('Password', { exact: true })).toHaveValue('')
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true)
      expect(authRequests).toEqual([])
    })
  }
}
