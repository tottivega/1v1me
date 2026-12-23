import { expect, test } from '@playwright/test'
import { CATALOG, GAME_IDS } from '../shared/catalog'

for (const id of GAME_IDS) {
  test(`${CATALOG[id].name} can be practiced and fits the screen`, async ({ page }) => {
    const errors: string[] = []
    page.on('pageerror', (error) => errors.push(error.message))
    page.on('console', (message) => message.type() === 'error' && errors.push(message.text()))
    await page.goto(`/practice/${id}`)
    await expect(page.getByRole('heading', { name: CATALOG[id].name })).toBeVisible()
    await expect(page.getByText(CATALOG[id].howTo)).toBeHidden({ timeout: 10_000 })

    // Every control the stage offers must be on screen and big enough to hit.
    const stage = page.locator('main')
    await page.waitForTimeout(1500)
    const overflow = await page.evaluate(() => ({
      x: document.documentElement.scrollWidth - innerWidth,
      y: document.documentElement.scrollHeight - innerHeight,
    }))
    expect(overflow.x).toBeLessThanOrEqual(0)
    expect(overflow.y).toBeLessThanOrEqual(0)
    const { width, height } = page.viewportSize()!
    for (const button of await stage.getByRole('button').all()) {
      // One that is no longer needed may be on its way off the screen.
      if (!(await button.isEnabled())) continue
      const box = await button.boundingBox()
      if (!box) continue
      expect(box.x).toBeGreaterThanOrEqual(-1)
      expect(box.y).toBeGreaterThanOrEqual(-1)
      expect(box.x + box.width).toBeLessThanOrEqual(width + 1)
      expect(box.y + box.height).toBeLessThanOrEqual(height + 1)
      expect(Math.min(box.width, box.height)).toBeGreaterThanOrEqual(38)
    }
    expect(errors).toEqual([])
  })
}

test('practice works with no server at all', async ({ page }) => {
  await page.route('**/api/**', (route) => route.abort())
  await page.goto('/')
  await page.getByRole('button', { name: 'Play against the bot' }).click()
  await expect(page.getByText('Round 1')).toBeVisible()
})
