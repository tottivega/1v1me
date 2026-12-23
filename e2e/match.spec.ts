import { expect, test, type Browser, type Page } from '@playwright/test'

let rooms = 0
const newRoom = () => `/room/E2E-${process.pid}-${++rooms}`

/** A person with their own browser, storage and name. Fails the test on any page error. */
async function person(browser: Browser, name: string, options = {}): Promise<Page> {
  const context = await browser.newContext(options)
  await context.addInitScript((nickname) => localStorage.setItem('nickname', nickname), name)
  const page = await context.newPage()
  page.on('pageerror', (error) => {
    throw error
  })
  return page
}

async function lobby(browser: Browser, contextOptions: object) {
  const path = newRoom()
  const ann = await person(browser, 'Ann', contextOptions)
  await ann.goto(path)
  await expect(ann.getByText('Send this to your rival')).toBeVisible()
  const bob = await person(browser, 'Bob', contextOptions)
  await bob.goto(path)
  await expect(ann.getByText('Bob', { exact: true })).toBeVisible()
  return { path, ann, bob }
}

/** Leaves only one game switched on. */
async function only(page: Page, game: string) {
  const games = page.getByRole('list').getByRole('button')
  for (const button of await games.all()) {
    if ((await button.innerText()).trim() === game) continue
    await button.click()
    await expect(button).toHaveAttribute('aria-pressed', 'false')
  }
}

const ready = (page: Page) => page.getByRole('button', { name: 'I am ready' }).click()

test('two people play a match to the end and go again', async ({ browser, contextOptions }) => {
  test.setTimeout(90_000)
  const { ann, bob } = await lobby(browser, contextOptions)
  await ann.getByRole('button', { name: '3', exact: true }).click()
  await only(ann, 'Coin Flip')
  await expect(bob.getByText('1 of 13 games are in')).toBeVisible()
  await ready(ann)
  await expect(bob.getByText('Ann is waiting for you.')).toBeVisible()
  await ready(bob)

  const over = ann.getByRole('button', { name: 'Rematch' })
  const next = ann.getByRole('button', { name: 'Next round' })
  while (!(await over.isVisible())) {
    await expect(over.or(next).first()).toBeVisible({ timeout: 30_000 })
    if (await next.isVisible()) {
      await next.click()
      await bob.getByRole('button', { name: 'Next round' }).click()
      await expect(next).toBeHidden()
    }
  }
  const titles = await Promise.all([ann, bob].map((p) => p.getByRole('heading').innerText()))
  expect(titles).toContain('You win')
  expect(titles.some((title) => /^(Ann|Bob) wins$/.test(title))).toBe(true)

  await over.click()
  await expect(bob.getByText('Ann wants a rematch.')).toBeVisible()
  await bob.getByRole('button', { name: 'Rematch' }).click()
  await expect(ann.getByText('Round 1')).toBeVisible()
})

test('a reload mid-match returns to the same seat', async ({ browser, contextOptions }) => {
  const { ann, bob } = await lobby(browser, contextOptions)
  await only(ann, 'Click Speed')
  await ready(ann)
  await ready(bob)
  const mash = ann.getByRole('button', { name: 'Mash' })
  await expect(mash).toBeVisible({ timeout: 10_000 })
  await bob.reload()
  await expect(bob.getByRole('button', { name: 'Mash' })).toBeVisible()
  await expect(ann.getByText('Bob dropped out')).toBeHidden()
})

test('quick taps on the rules all count over a slow line', async ({ browser, contextOptions }) => {
  const ann = await person(browser, 'Ann', contextOptions)
  await ann.routeWebSocket(/\/api\/ws/, (line) => {
    const server = line.connectToServer()
    server.onMessage((message) => void setTimeout(() => line.send(message), 400))
  })
  await ann.goto(newRoom())
  await ann.getByRole('button', { name: 'Kaboom' }).click()
  await ann.getByRole('button', { name: 'Coin Flip' }).click()
  await ann.getByRole('button', { name: 'Click Speed' }).click()
  await ann.waitForTimeout(1500)
  await expect(ann.getByText('10 of 13 games are in')).toBeVisible()
})

test('keys pressed while the match is paused count for nothing', async ({
  browser,
  contextOptions,
}) => {
  const { path, ann, bob } = await lobby(browser, contextOptions)
  await only(ann, 'Click Speed')
  await ready(ann)
  await ready(bob)
  await expect(ann.getByRole('button', { name: 'Mash' })).toBeVisible({ timeout: 10_000 })
  for (let i = 0; i < 3; i++) await ann.keyboard.press('Space')
  await expect(bob.locator('main')).toContainText('3')
  await bob.goto('/')
  await expect(ann.getByText('Bob dropped out')).toBeVisible()
  for (let i = 0; i < 10; i++) await ann.keyboard.press('Space')
  await bob.goto(path)
  await expect(ann.getByText('Bob dropped out')).toBeHidden()
  await ann.keyboard.press('Space')
  await expect(ann.locator('main')).toContainText('4')
  await expect(bob.locator('main')).toContainText('4')
})

test('leaving gives the match to whoever stayed', async ({ browser, contextOptions }) => {
  const { ann, bob } = await lobby(browser, contextOptions)
  await only(ann, 'Click Speed')
  await ready(ann)
  await ready(bob)
  await bob.getByRole('button', { name: 'Leave the match' }).click()
  await bob.getByRole('button', { name: 'Leave', exact: true }).click()
  await expect(bob).toHaveURL('/')
  await expect(ann.getByRole('heading', { name: 'You win' })).toBeVisible()
  await expect(ann.getByText('Bob left the match.')).toBeVisible()
})

test('a third visitor is offered a seat in the stands', async ({ browser, contextOptions }) => {
  const { path } = await lobby(browser, contextOptions)
  const cid = await person(browser, 'Cid', contextOptions)
  await cid.goto(path)
  await cid.getByRole('button', { name: 'Watch the match' }).click()
  await expect(cid.getByText('Ann', { exact: true })).toBeVisible()
  await expect(cid.getByRole('button', { name: 'I am ready' })).toHaveCount(0)
})

test('someone new names themselves before joining', async ({ page }) => {
  await page.goto(newRoom())
  await expect(page.getByRole('heading', { name: 'You have been challenged' })).toBeVisible()
  await page.getByRole('radio', { name: 'Octopus' }).click()
  await page.getByLabel('Your name').fill('Dee')
  await page.getByRole('button', { name: 'Accept' }).click()
  await expect(page.getByText('Dee', { exact: true })).toBeVisible()
})

test('open rooms are listed and joinable', async ({ browser, contextOptions, page }) => {
  const host = await person(browser, `Host${process.pid % 9999}`, contextOptions)
  await host.goto(newRoom())
  await host.getByRole('button', { name: 'Anyone can join' }).click()
  await page.addInitScript(() => localStorage.setItem('nickname', 'Guest'))
  await page.goto('/rooms')
  const name = await host.evaluate(() => localStorage.getItem('nickname')!)
  await page.getByRole('listitem').filter({ hasText: name }).getByRole('button').click()
  await expect(host.getByText('Guest', { exact: true })).toBeVisible()
})
