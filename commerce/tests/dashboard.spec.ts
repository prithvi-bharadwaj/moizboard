import { expect, test } from '@playwright/test'
import { demo, totals, reportForClaude, parseCSV, replaceMonths } from '../data'
import { readFile } from 'node:fs/promises'

test('statement uses cents and supplies Claude with calculated differences', () => {
  const csv =
    'date,source,gross,discounts,refunds,orders,cogs,fulfillment,fees,ads,overhead,tax\n2026-02-01,Store,123.45,3,4,5,20,1,2,3,4,5'
  const rows = parseCSV(csv)
  expect(totals(rows)).toMatchObject({
    sales: 116.45,
    grossProfit: 96.45,
    contribution: 90.45,
    profit: 81.45,
    aov: 23.29,
  })
  expect(replaceMonths(rows, rows)).toEqual(rows)
  expect(() => parseCSV(csv.replace('02-01', '02-31'))).toThrow()
  expect(() => parseCSV(csv.replace('123.45', 'nope'))).toThrow()
  expect(reportForClaude(demo('2026-11'), demo('2026-10')).change).toMatchObject({
    profit: 41297,
    sales: 235307,
    grossProfit: 155522,
    cogs: 79785,
  })
})
test('navigates, drills down, changes month, and exports the visible statement', async ({ page }) => {
  await page.goto('/')
  await expect(page.locator('.kpi strong').first()).toHaveText('$1,284,632')
  await page.locator('.kpi').nth(1).click()
  await expect(page.getByLabel('Chart metric')).toHaveValue('profit')
  await page.getByLabel('Frequency').selectOption('w')
  await expect(page.locator('.plot .tick')).toHaveCount(5)
  await page.locator('.legend button').click()
  await expect(page.locator('.legend button')).toHaveAttribute('aria-pressed', 'false')
  await page.getByText('Amazon', { exact: true }).first().click()
  await expect(page.locator('h1')).toHaveText('Sales channels')
  await page.getByText('Gross sales', { exact: true }).click()
  await expect(page.locator('.child td').first()).toHaveText('Amazon')
  await page.getByText('All sources').click()
  await expect(page.locator('.source-link')).toHaveCount(4)
  await page.locator('header .btn').first().click()
  await page.getByRole('button', { name: 'Oct', exact: true }).click()
  await page.getByTitle('Monthly P&L', { exact: true }).click()
  const d = page.waitForEvent('download')
  await page.getByRole('button', { name: 'Export P&L' }).click()
  expect(await readFile(await (await d).path(), 'utf-8')).toContain('Net sales,1049325.00')
})
test('import, retry, persist, switch back to demo, delete', async ({ page }) => {
  await page.goto('/')
  for (let i = 0; i < 2; i++) {
    await page.getByTitle('Integrations').click()
    await page.getByText('Import CSV', { exact: true }).click()
    const upload = page.locator('input[type=file]')
    const file = { name: 'book.csv', mimeType: 'text/csv', buffer: Buffer.from('bad csv') }
    await upload.setInputFiles(file)
    await expect(page.getByRole('alert')).toBeVisible()
    await upload.setInputFiles({
      ...file,
      buffer: Buffer.from(
        'date,source,gross,orders,ads\n2026-07-04,Amazon,1000,20,0\n2026-07-04,Meta Ads,0,0,150',
      ),
    })
    await page.getByText('Save and view overview').click()
    await expect(page.locator('.kpi strong').nth(1)).toHaveText('$850')
    await expect(page.locator('.notice')).toContainText('Missing costs')
  }
  await page.reload()
  await expect(page.locator('.kpi strong').first()).toHaveText('$1,000')
  await page.locator('.badge').click()
  await page.getByText('Demo workspace', { exact: false }).first().click()
  await expect(page.locator('.kpi strong').first()).toHaveText('$1,284,632')
  await page.getByTitle('Integrations').click()
  await page.getByText('Remove', { exact: true }).first().click()
  await page.getByText('Remove records').click()
  await expect(page.locator('.saved')).toHaveCount(1)
})
test('small screens, server boundary and Claude payload', async ({ page, request }) => {
  const blocked = await request.post('/api/status', {
    data: {},
    headers: { Origin: 'https://example.org' },
  })
  expect(blocked.status()).toBe(403)
  await page.route('**/api/status', (route) => route.fulfill({ json: { Claude: { ready: true } } }))
  await page.route('**/api/ask', (route) => {
    expect(route.request().postDataJSON().report.change.profit).toEqual(41297)
    return route.fulfill({ json: { answer: 'Profit increased by **$41,297**.' } })
  })
  await page.goto('/')
  await page.locator('.ring').waitFor()
  for (const width of [320, 390, 768, 900, 1024, 1280, 1440]) {
    await page.setViewportSize({ width, height: 800 })
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width)
  }
  await page.setViewportSize({ width: 390, height: 844 })
  await page.locator('header .dark').click()
  await page.locator('.prompt').first().click()
  await expect(page.locator('.answer strong')).toHaveText('$41,297')
  await page.keyboard.press('Escape')
  await page.getByLabel('Open menu').click()
  await page.getByTitle('Marketing').click()
  await expect(page.locator('h1')).toHaveText('Marketing')
})

test('mobile profit, cohort repeat, and spend sensitivity', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 })
  await page.goto('/')
  await page.locator('.brief').click()
  await page.locator('.bridge button').click()
  await expect(page.locator('.math')).toContainText('$186,307')
  await page.locator('.dock').getByText('Retention').click()
  await expect(page.locator('.big-rate')).toHaveText('49%')
  await page.getByRole('switch').click()
  await expect(page.locator('.big-rate')).toHaveText('37%')
  await expect(page.locator('.products')).toContainText('-10 pts')
  await page.getByText('60d', { exact: true }).click()
  await expect(page.locator('.cohorts button').first()).toContainText('Sep 2026')
  await page.locator('.dock').getByText('Ads').click()
  await expect(page.locator('.scenario')).toContainText('$168,361')
  await page.getByRole('slider').fill('0')
  await expect(page.locator('.scenario')).toContainText('$186,307')
})

test('private stores are isolated and roll up into a weighted portfolio', async ({ page }) => {
  await page.goto('/')
  for (const [store, amount] of [
    ['Alpha', 500],
    ['Beta', 700],
  ] as const) {
    await page.getByTitle('Switch workspace').click()
    await page.getByText('+ Add store', { exact: true }).click()
    await page.getByLabel('Store name', { exact: true }).fill(store)
    await page.getByRole('button', { name: 'Add store', exact: true }).click()
    await page.getByText('Import CSV', { exact: true }).click()
    await page
      .locator('input[type=file]')
      .setInputFiles({
        name: 'input.csv',
        mimeType: 'text/csv',
        buffer: Buffer.from('date,source,gross,orders,cogs\n2026-11-01,Shopify,' + amount + ',10,100'),
      })
    await page.getByText('Save and view overview').click()
    await expect(page.locator('.kpi strong').first()).toHaveText('$' + amount)
  }
  await page.reload()
  await page.getByTitle('Portfolio', { exact: true }).click()
  await expect(page.locator('.founder-tabs')).toContainText('$1,200')
  await page.getByLabel('Open Alpha overview').click()
  await expect(page.locator('.kpi strong').first()).toHaveText('$500')
})
