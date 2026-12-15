import { test, expect } from '@playwright/test'
import { demo, demoMonth, totals } from '../data'
import { brands, brandRows } from '../founderData'
import {
  forecast,
  horizon,
  retailAccounts,
  retailMetrics,
  sampleStock,
  supplyDate,
} from '../supplyData'

test('Inventory projection honors lead time, advance payment, lost demand and express freight', () => {
  const rows = demo(demoMonth)
  const stock = sampleStock(rows, demoMonth)
  const base = forecast(rows, demoMonth, stock, 385000, 0, false)
  const urgent = forecast(rows, demoMonth, stock, 385000, 0, true)
  expect(base.plans[0].name).toBe('Deodorant')
  expect(base.lost).toBe(8652)
  expect(base.plans[0].cover).toBe(12)
  expect(supplyDate(demoMonth, base.plans[0].arrival)).toBe('Dec 19')
  expect(base.low.value).toBeCloseTo(385000 - base.payments[0])
  expect(urgent.lost).toBe(0)
  expect(urgent.plans[0].orders[0].rush).toBeCloseTo(16611.84)
  expect(urgent.closing).toBeGreaterThan(base.closing)
  expect(urgent.balances).toHaveLength(horizon + 1)
  expect(urgent.payments.reduce((s, x) => s + x, 0)).toBeCloseTo(urgent.cashNeeded)
  expect(forecast(rows, demoMonth, stock, 385000, 20, false).lost).toBeGreaterThan(base.lost)
})

test('Long supplier lead times preserve purchase dates and cap losses at week 13', () => {
  const rows = demo(demoMonth)
  const custom = [{ name: 'Soap', lead: 100, daily: 100, cost: 5, onHand: 800 }]
  const base = forecast(rows, demoMonth, custom, 10000, 0, false)
  const rushed = forecast(rows, demoMonth, custom, 10000, 0, true)
  expect(base.lost).toBe(8300)
  expect(base.plans[0].gap).toBe(base.lost)
  expect(rushed.lost).toBe(0)
  expect(rushed.plans[0].orders.every((o) => o.day >= 0)).toBe(true)
  expect(rushed.low.value).toBeLessThan(0)
})

test('Retail allocations reconcile to every demo brand and use weighted store velocity', () => {
  for (const brand of brands) {
    const rows = brandRows(demoMonth, brand.id)
    const accounts = retailAccounts(rows, true, brand.id)
    expect(totals(accounts.map((a) => a.row))).toEqual(
      totals(rows.filter((r) => r.source === 'Wholesale')),
    )
    const retail = retailMetrics(accounts, demoMonth, 20)
    expect(retail.velocity).toBeCloseTo(((retail.units / retail.stores) * 7) / 30)
    expect(retail.projected).toBeCloseTo(retail.contribution + retail.gain)
    expect(retail.gain).toBeCloseTo(retail.discounts * 0.2)
  }
  const imported = retailAccounts(
    [
      {
        date: '2026-11-01',
        source: 'My account',
        gross: 100,
        discounts: 20,
        refunds: 5,
        cogs: 25,
        fees: 1,
      },
    ],
    false,
  )
  expect(retailMetrics(imported, demoMonth, 0)).toMatchObject({
    contribution: 49,
    sales: 75,
    velocity: null,
  })
})

test('Inventory and retail scenarios fit a phone and recalculate when edited', async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 812 })
  await page.goto('/')
  await page.getByLabel('Open menu').click()
  await page.getByTitle('Inventory', { exact: true }).click()
  await expect(page.locator('.sp-action')).toContainText('8,652 units at risk')
  await page.getByRole('switch', { name: 'Expedite first PO' }).click()
  await expect(page.locator('.sp-action')).toContainText('Covered for 13 weeks')
  await page.locator('.sp-setup summary').click()
  await page.locator('.sp-setup input[name=cash]').fill('500000')
  await page.getByText('Update plan', { exact: true }).click()
  await expect(page.locator('.sp-fine')).toContainText('$500,000')
  await expect(page.locator('.sp-setup')).not.toHaveAttribute('open')
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(375)
  await page.getByLabel('Open menu').click()
  await page.getByTitle('Retail', { exact: true }).click()
  await expect(page.locator('.sp-stats')).toContainText('$102,374')
  await page.getByRole('button', { name: /Midwest/ }).click()
  await expect(page.locator('.sp-stats')).toContainText('54.4%')
  await page.getByRole('slider', { name: 'Trade discount reduction' }).fill('0')
  await expect(page.locator('.sp-result')).toContainText('+$0')
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(375)
})
