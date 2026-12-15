import { expect, test } from '@playwright/test'
import {
  channels,
  closeCSV,
  hasTimingMatch,
  latePayment,
  parseBalance,
  reconcile,
  readControls,
  sampleInputs,
} from '../closeData'
import { demo, demoMonth, totals } from '../data'

test('settlement timing resolves the November cash gap without changing accrual profit', () => {
  const rows = demo(demoMonth)
  const book = Object.fromEntries(channels(rows).map((c) => [c.source, sampleInputs(c, demoMonth)]))
  const draft = reconcile(rows, book)
  expect(draft).toMatchObject({ total: 8, matched: 7, ready: false })
  const amazon = draft.checks.find((c) => c.source === 'Amazon')!
  expect(amazon).toMatchObject({ bankDelta: -482000, ledgerDelta: 0, expected: 28197700 })
  expect(hasTimingMatch(amazon, demoMonth, true)).toBe(true)
  expect(hasTimingMatch(amazon, demoMonth, false)).toBe(false)
  expect(closeCSV(rows, book, demoMonth, true, false)).toContain('"Draft"')
  book.Amazon.ending += latePayment
  expect(reconcile(rows, book)).toMatchObject({ matched: 8, ready: true })
  expect(totals(rows).profit).toBe(186307)
  const csv = closeCSV(rows, book, demoMonth, true, true)
  expect(csv).toContain('"AMZ-1130-B"')
  expect(csv).toContain('"Net profit","186307.00"')
  expect(csv).toContain('"Ready for review"')
})

test('independent checks never offset opposing variances or count missing inputs as zero', () => {
  const rows = [
    {
      source: 'Shopify',
      date: '2026-10-30',
      gross: 105.01,
      refunds: 3.88,
      discounts: 1.04,
      fees: 2.16,
    },
  ]
  const control = { ledger: 10009, opening: 201, ending: 345, withheld: 216, bank: 9649 }
  expect(reconcile(rows, {})).toMatchObject({ matched: 0, total: 2, ready: false })
  expect(reconcile(rows, { Shopify: control })).toMatchObject({ matched: 2, ready: false })
  const mismatch = reconcile(rows, { Shopify: { ...control, ledger: 10010, bank: 9648 } })
  expect(mismatch.checks[0]).toMatchObject({ bankDelta: -1, ledgerDelta: 1 })
  expect(mismatch.matched).toBe(0)
  expect(mismatch.missing).toContain('Cost of goods sold')
  expect(reconcile([], {}).ready).toBe(false)
  expect(parseBalance('2.01')).toEqual(201)
  expect(parseBalance('-0.30')).toEqual(-30)
  expect(() => parseBalance('1.999')).toThrow()
  expect(() => parseBalance('')).toThrow()
})

test('control CSV aggregates daily receipts and rejects missing or conflicting evidence', () => {
  const month = '2026-11'
  const rows = [{ source: 'Shopify', gross: 105, fees: 5, date: '2026-11-02' }]
  const csv = [
    'date,source,type,amount',
    '2026-11-01,Shopify,opening,0',
    '2026-11-30,Shopify,ending,10',
    '2026-11-02,Shopify,ledger,105',
    '2026-11-02,Shopify,withheld,5',
    '2026-11-03,Shopify,bank,100',
    '2026-11-09,Shopify,bank,-10',
  ].join('\n')
  const book = readControls(csv, month, rows)
  expect(book.Shopify?.bank).toBe(9000)
  expect(reconcile(rows, book).matched).toBe(2)
  expect(() => readControls(csv.replace('2026-11-09', '2026-12-09'), month, rows)).toThrow()
  expect(() => readControls(csv.replace('withheld', 'bank'), month, rows)).toThrow()
  expect(() => readControls(csv.replace('Shopify', 'Amazon'), month, rows)).toThrow()
  expect(() => readControls(csv + '\n2026-11-30,Shopify,ending,10', month, rows)).toThrow()
})

test('mobile gap review, evidence, close export and reset', async ({ page }) => {
  await page.goto('/')
  await page.getByTitle('Monthly close', { exact: true }).click()
  await page.setViewportSize({ width: 390, height: 844 })
  await expect(page.locator('.cl-message')).toContainText('$4,820')
  await page.getByRole('button', { name: 'Review gap' }).click()
  await expect(page.locator('.cl-evidence')).toContainText('AMZ-1130-B')
  await page.getByRole('button', { name: 'Apply payout timing' }).click()
  await expect(page.locator('.cl-message')).toContainText('8 of 8')
  const download = page.waitForEvent('download')
  await page.getByRole('button', { name: 'Export close' }).click()
  expect((await download).suggestedFilename()).toContain('close-2026-11.csv')
  await expect(page.locator('.cl-exported')).toContainText('CSV exported')
  await page.getByRole('button', { name: 'Reset demo' }).click()
  await expect(page.locator('.cl-exported')).toHaveCount(0)
  await expect(page.locator('.cl-message')).toContainText('7 of 8')
})
