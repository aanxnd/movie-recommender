import { test, expect } from '@playwright/test'
import { mkdir } from 'node:fs/promises'
import { resolve } from 'node:path'
import { THEMES } from '../src/themes.js'

test('cinematic signup/login fit desktop, tablet and mobile with local artwork and masked secrets', async ({ page }) => {
  const remote = []
  await page.route('**/*', route => {
    if (!route.request().url().startsWith('http://127.0.0.1:5180/')) { remote.push(route.request().url()); return route.abort() }
    return route.continue()
  })
  await page.emulateMedia({ reducedMotion: 'reduce' })
  for (const screen of ['social-signup', 'social-login']) for (const width of [1440, 768, 390, 320]) {
    await page.setViewportSize({ width, height: 900 })
    await page.goto('/browser/account-demo.html?screen=' + screen)
    await page.evaluate(() => document.fonts.ready)
    for (const name of ['Google', 'Discord', 'GitHub']) await expect(page.getByRole('button', { name: 'Continue with ' + name })).toBeVisible()
    expect(await page.locator('.social-mark, .brand-mark, .auth-cinema').evaluateAll(images => images.every(i => i.complete && i.naturalWidth > 0))).toBe(true)
    await expect(page.getByLabel('Password', { exact: true })).toHaveAttribute('type', 'password')
    await expect(page.locator('label').filter({ hasText: 'Email address' })).toHaveCSS('font-family', /Cormorant Garamond/)
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true)
    if (width === 1440) {
      const editorial = await page.locator('.auth-editorial').boundingBox(), card = await page.locator('.auth-card').boundingBox()
      expect(Math.abs(editorial.y + editorial.height / 2 - card.y - card.height / 2)).toBeLessThan(2)
    }
    if (process.env.MOVELLE_SCREENSHOT_DIR && [1440, 390].includes(width)) {
      await mkdir(process.env.MOVELLE_SCREENSHOT_DIR, { recursive: true })
      await page.screenshot({ path: resolve(process.env.MOVELLE_SCREENSHOT_DIR, `${screen}-${width}.png`), fullPage: true, animations: 'disabled' })
    }
  }
  await page.goto('/browser/account-demo.html')
  await expect(page.getByText('Passwords do not match yet', { exact: true })).toBeVisible()
  await page.getByLabel('Password', { exact: true }).fill('fictional-password')
  await expect(page.locator('[aria-label="Password requirements"] li')).toHaveAttribute('data-met', 'true')
  await page.getByLabel('Confirm password', { exact: true }).fill('fictional-password')
  await expect(page.getByText('Passwords match', { exact: true })).toBeVisible()
  await page.goto('/browser/account-demo.html?screen=login')
  await expect(page.getByLabel('Password', { exact: true })).toHaveAttribute('type', 'password')
  expect(remote).toEqual([])
})

test('account text, gold status, focus and input boundaries retain contrast in every selectable theme', async ({ page }) => {
  for (const theme of THEMES) {
    await page.goto('/browser/account-demo.html?screen=social-signup')
    await page.getByRole('button', { name: 'Change website theme' }).click()
    await page.getByRole('radio', { name: theme.name, exact: true }).check()
    await page.getByRole('button', { name: 'Done', exact: true }).click()
    const ratios = await page.evaluate(() => {
      const style = getComputedStyle(document.querySelector('.auth-page'))
      const canvas = document.createElement('canvas'), ctx = canvas.getContext('2d')
      function rgb(color) { ctx.clearRect(0, 0, 1, 1); ctx.fillStyle = color; ctx.fillRect(0, 0, 1, 1); return [...ctx.getImageData(0, 0, 1, 1).data].slice(0, 3).map(c => c / 255) }
      function light(color) { return color.map(c => c <= .04045 ? c / 12.92 : ((c + .055) / 1.055) ** 2.4).reduce((sum, c, i) => sum + c * [.2126, .7152, .0722][i], 0) }
      function contrast(a, b) { const l = [light(a), light(b)].sort((x, y) => y - x); return (l[0] + .05) / (l[1] + .05) }
      const token = name => rgb(style.getPropertyValue(name)), accent = token('--auth-accent'), bg = token('--bg'), surface = token('--surface')
      const surfaces = [bg, surface, surface.map((c, i) => c * .97 + accent[i] * .03)]
      const text = surfaces.flatMap(s => ['--text', '--muted', '--auth-accent'].map(t => contrast(token(t), s)))
      const border = rgb(getComputedStyle(document.querySelector('.auth-password')).borderTopColor)
      return { text: Math.min(...text), border: Math.min(...surfaces.map(s => contrast(border, s))),
        cta: contrast(rgb(getComputedStyle(document.querySelector('.auth-submit')).color), accent) }
    })
    expect(ratios.text, theme.name).toBeGreaterThanOrEqual(4.5)
    expect(ratios.border, theme.name).toBeGreaterThanOrEqual(3)
    expect(ratios.cta, theme.name).toBeGreaterThanOrEqual(4.5)
  }
})
