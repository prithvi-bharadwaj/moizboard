import { test, expect } from '@playwright/test'
import { demo, totals } from '../data'
import { brandRows, portfolioFor, dailyFor } from '../founderData'

test('portfolio reconciles both stores and uses sales-weighted margin', () => {
  const { byBrand, now, prior } = portfolioFor('2026-11')
  expect(brandRows('2026-11', 'native')).toEqual(demo('2026-11'))
  expect(now).toEqual(totals(byBrand.flatMap((b) => b.rows)))
  expect(prior).toEqual(totals(byBrand.flatMap((b) => b.before)))
  expect(now).toMatchObject({ profit: 217924, sales: 2119232 })
  expect(now.margin).toBeCloseTo((100 * 217924) / 2119232, 6)
  const caskers = byBrand.find((b) => b.id === 'caskers')!
  expect(caskers.now.sales).toBeGreaterThan(caskers.prior.sales)
  expect(caskers.now.profit - caskers.prior.profit).toBe(-29583)
})

test('daily baseline uses previous matching weekdays across month boundaries and skips missing records', () => {
  const rows = demo('2026-11')
  const before = demo('2026-10')
  const full = dailyFor(rows, before, '2026-11-02', 'weekday')
  expect(full.dates).toEqual(['2026-10-05', '2026-10-12', '2026-10-19', '2026-10-26'])
  const sparse = dailyFor(
    rows,
    before.filter((r) => r.date === '2026-10-26'),
    '2026-11-02',
    'weekday',
  )
  expect(sparse.dates).toEqual(['2026-10-26'])
  expect(sparse.prior).toEqual(totals(before.filter((r) => r.date === '2026-10-26')))
  expect(dailyFor(rows, [], '2026-11-01', 'previous').dates).toEqual([])
})

test('brief exposes anomalies and historical figures, portfolio changes the selected store', async ({
  page,
}) => {
  await page.goto('/')
  await page.getByTitle('Daily brief', { exact: true }).click()
  await expect(page.locator('.founder-hero strong')).toHaveText('$15,860')
  await expect(page.locator('.founder-signal').first()).toContainText('Refund rate up')
  await expect(page.locator('.founder-signal').last()).toContainText('21.5% of sales')
  await page.getByLabel('Brief date').selectOption('2026-11-27')
  await expect(page.locator('.founder-hero strong')).toHaveText('$22,034')
  await page.getByLabel('Daily comparison').selectOption('week')
  await expect(page.locator('.founder-hero')).toContainText('7 prior days')
  await page.getByLabel('Previous report date').click()
  await expect(page.getByLabel('Brief date')).toHaveValue('2026-11-26')
  await page.getByTitle('Portfolio', { exact: true }).click()
  await page.locator('.founder-tabs').getByText('Net margin').click()
  await expect(page.locator('.founder-rank').first()).toContainText('Native')
  for (const width of [390, 320]) {
    await page.setViewportSize({ width, height: 844 })
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(width)
  }
  await page.getByLabel('Open Caskers overview').click()
  await expect(page.locator('.kpi strong').first()).toHaveText('$834,600')
})

test('imports remain isolated, even without saved stores', () => {
  const empty = portfolioFor('2026-11', [])
  expect(empty.byBrand).toHaveLength(0)
  expect(empty.comparable).toBe(false)
  expect(empty.now.sales).toBe(0)
  const november = { date: '2026-11-01', source: 'Shopify', gross: 100, cogs: 60 }
  const october = { ...november, date: '2026-10-07', gross: 200 }
  const mixed = portfolioFor('2026-11', [
    { id: 'one', name: 'Alpha', rows: [november, october, { ...november, date: '2025-11-03' }] },
    { id: 'two', name: 'Beta', rows: [november] },
    { id: 'three', name: 'Gamma', rows: [october] },
  ])
  expect(mixed.now.sales).toBe(200)
  expect(mixed.prior.sales).toBe(400)
  expect(mixed.reportingCount).toBe(2)
  expect(mixed.comparable).toBe(false)
  expect(mixed.byBrand.map((b) => b.comparable)).toEqual([true, false, false])
  expect(mixed.byBrand[2].current.hasRows).toBe(false)
})

test('zero net sales or unreported sales cannot produce margin comparisons', () => {
  const october = { date: '2026-10-07', source: 'Shopify', gross: 200 }
  const partial = portfolioFor('2026-11', [
    { id: 'one', name: 'Alpha', rows: [october, { ...october, date: '2026-11-01', refunds: 200 }] },
    {
      id: 'two',
      name: 'Beta',
      rows: [october, { date: '2026-11-03', source: 'Stripe', fees: 12 }],
    },
  ])
  expect(partial.now.profit).toBe(-12)
  expect(partial.comparable).toBe(false)
  expect(partial.salesComplete).toBe(false)
  expect(partial.byBrand[0].current.hasSales).toBe(true)
  expect(partial.byBrand[1].current.hasSales).toBe(false)
  expect(partial.byBrand.map((b) => b.current.hasMargin)).toEqual([false, false])
})
