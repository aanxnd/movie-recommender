import { test, expect } from '@playwright/test'
import { readFile } from 'node:fs/promises'

for (const width of [390, 1440]) {
  test('branded account emails remain readable without remote content at ' + width, async ({ page }) => {
    const requests = []
    page.on('request', r => requests.push(r.url()))
    await page.setViewportSize({ width, height: 1000 })
    for (const name of ['recovery', 'email-change', 'reauthentication']) {
      const html = await readFile(new URL('../../supabase/templates/' + name + '.html', import.meta.url), 'utf8')
      await page.setContent(html.replace('{{ .Token }}', '123456').replace('{{ .ConfirmationURL }}', 'https://example.invalid/offline-only'))
      await expect(page.getByRole('main')).toBeVisible()
      await expect(page.getByRole('heading', { level: 1 })).toBeVisible()
      await expect(page.getByRole('main')).toContainText('MOVELLE')
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true)
      if (name === 'reauthentication') await expect(page.getByRole('link')).toHaveCount(0)
      else await expect(page.getByRole('link')).toHaveAttribute('href', 'https://example.invalid/offline-only')
    }
    expect(requests).toEqual([])
  })
}
