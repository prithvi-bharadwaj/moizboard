import { costs, demoMonth, groups, labels, money, offset, statement, totals, type Row } from './data'

export const inputLabels = {
  ledger: 'Ledger net sales',
  withheld: 'Fees withheld from payouts',
  opening: 'Opening unsettled balance',
  ending: 'Closing unsettled balance',
  bank: 'Bank deposits, net of reversals',
}
export type BalanceKey = keyof typeof inputLabels
export const balanceKeys = Object.keys(inputLabels) as BalanceKey[]
// Reconcile integer cents. Missing data is distinct from a reported zero.
export type Balances = Record<BalanceKey, number>
export type Books = Record<string, Balances | undefined>
export const usd = (cents: number) => money(cents / 100, cents % 100 === 0 ? 0 : 2)
export const latePayment = 482000
export const paymentRef = 'AMZ-1130-B'

export function parseBalance(raw: string) {
  const amount = raw.trim()
  if (!/^-?\d{1,11}(\.\d{1,2})?$/.test(amount))
    throw Error('Use USD amounts with up to two decimal places.')
  return Math.round(Number(amount) * 100)
}

export function channels(rows: Row[]) {
  const hasRevenue = new Set(
    rows.filter((r) => r.gross || r.orders || r.refunds || r.discounts).map((r) => r.source),
  )
  return groups(rows)
    .filter((c) => hasRevenue.has(c.source))
    .map((c) => ({
      source: c.source,
      sales: Math.round(c.sales * 100),
      fees: Math.round(c.fees * 100),
    }))
}

type Channel = ReturnType<typeof channels>[number]

function demoPending(source: string, month: string) {
  const base =
    (
      { Shopify: 21900, Amazon: 13600, 'TikTok Shop': 5090, Wholesale: 28300 } as Record<string, number>
    )[source] || 0
  return Math.round(base * (1 + Number(month.slice(5)) / 60)) * 100
}

export function sampleInputs(channel: Channel, month: string, brand = 'latherfield'): Balances {
  const opening = demoPending(channel.source, offset(month, -1))
  const ending = demoPending(channel.source, month)
  const missing =
    brand === 'latherfield' && month === demoMonth && channel.source === 'Amazon' ? latePayment : 0
  return {
    ledger: channel.sales,
    withheld: channel.fees,
    opening,
    ending: ending - missing,
    bank: channel.sales - channel.fees + opening - ending,
  }
}

export function reconcile(rows: Row[], books: Books) {
  const checks = channels(rows).map((c) => {
    const entry = Object.hasOwn(books, c.source) ? books[c.source] : undefined
    if (!entry) return { ...c, entry, expected: null, bankDelta: null, ledgerDelta: null }
    const expected = c.sales - entry.withheld + entry.opening - entry.ending
    return {
      ...c,
      entry,
      expected,
      bankDelta: entry.bank - expected,
      ledgerDelta: entry.ledger - c.sales,
    }
  })
  const deltas = checks.flatMap((c) => [c.ledgerDelta, c.bankDelta])
  const matched = deltas.filter((v) => v === 0).length
  const missing = costs.filter((k) => !rows.some((r) => r[k] !== undefined)).map((k) => labels[k])
  const ready = checks.length > 0 && matched === deltas.length && !missing.length
  return { checks, matched, total: deltas.length, missing, ready }
}

export type Check = ReturnType<typeof reconcile>['checks'][number]

export function hasTimingMatch(check: Check, month: string, sample: boolean) {
  if (!sample || month !== demoMonth || check.source !== 'Amazon' || !check.entry) return false
  const initial = sampleInputs(check, month)
  return balanceKeys.every((k) => initial[k] === check.entry![k])
}

export function closeCSV(
  rows: Row[],
  books: Books,
  month: string,
  sample: boolean,
  applied: boolean,
  brand = '',
) {
  const { checks, missing, ready } = reconcile(rows, books)
  const data = totals(rows)
  const decimal = (n: number | null | undefined) => (n == null ? '' : (n / 100).toFixed(2))
  return [
    [
      'Daybook monthly close',
      month,
      sample ? 'Demo' : 'Imported',
      ready ? 'Ready for review' : 'Draft',
      brand,
    ],
    ['Unreported cost categories', missing.join(' / ') || 'None'],
    [
      'Source',
      'Net sales',
      'Ledger sales',
      'Ledger less sales',
      'Fees withheld',
      'Opening unsettled',
      'Closing unsettled',
      'Expected deposits',
      'Bank deposits',
      'Bank less expected',
      'Status',
    ],
    ...checks.map((c) => [
      c.source,
      decimal(c.sales),
      decimal(c.entry?.ledger),
      decimal(c.ledgerDelta),
      decimal(c.entry?.withheld),
      decimal(c.entry?.opening),
      decimal(c.entry?.ending),
      decimal(c.expected),
      decimal(c.entry?.bank),
      decimal(c.bankDelta),
      !c.entry ? 'No inputs' : c.ledgerDelta || c.bankDelta ? 'Review' : 'Matched',
    ]),
    ['Expected deposits = Net sales - Fees withheld + Opening unsettled - Closing unsettled'],
    ...(applied
      ? [
          [
            paymentRef,
            'Paid December 2 2026',
            decimal(latePayment),
            'Included in Amazon closing unsettled',
          ],
        ]
      : []),
    [],
    ['Profit and loss', 'USD'],
    ...statement.map((k) => [labels[k] + (k === 'margin' ? ' (%)' : ''), data[k].toFixed(2)]),
    ['Deductions and costs are shown as positive amounts. Settlement timing does not change profit.'],
  ]
    .map((line) => line.map((cell) => '"' + cell.replaceAll('"', '""') + '"').join(','))
    .join('\r\n')
}

/** Control postings are intentionally isolated from the P&L. Match by source and month,
 * summing ledger sales, withheld fees and bank receipts independently. */
export function readControls(csv: string, month: string, rows: Row[]): Books {
  const sources = new Set(channels(rows).map((c) => c.source))
  const lines = csv
    .trim()
    .split(/\r?\n/)
    .filter((line) => line.trim())
  const split = (line: string) => line.split(',').map((s) => s.trim().replace(/^"|"$/g, ''))
  const names = split(lines.shift() || '').map((name) => name.toLowerCase())
  if (
    names.length !== 4 ||
    !['date', 'source', 'type', 'amount'].every((name) => names.includes(name))
  ) {
    throw Error('Use the four column names from the template.')
  }
  const records = new Map<string, Partial<Balances>>()
  for (const [index, line] of lines.entries()) {
    const values = split(line)
    const [date, source, key, amount] = ['date', 'source', 'type', 'amount'].map(
      (name) => values[names.indexOf(name)],
    )
    const rowLabel = 'Row ' + (index + 2)
    if (
      values.length !== 4 ||
      !/^\d{4}-\d\d-\d\d$/.test(date) ||
      !date.startsWith(month + '-') ||
      !Number.isFinite(Date.parse(date)) ||
      new Date(date).toISOString().slice(0, 10) !== date
    )
      throw Error(rowLabel + ' must have four fields and a date in ' + month + '.')
    if (!sources.has(source))
      throw Error(rowLabel + ' has no matching sales channel. Check the spelling and month.')
    if (!balanceKeys.includes(key as BalanceKey))
      throw Error(rowLabel + ' has an unknown type. Use the names in the template.')
    const entry = records.get(source) || {}
    const k = key as BalanceKey
    if ((k === 'opening' || k === 'ending') && entry[k] !== undefined)
      throw Error(rowLabel + ' duplicates a ' + k + ' balance for ' + source + '.')
    const next = (entry[k] || 0) + parseBalance(amount)
    if (!Number.isSafeInteger(next)) throw Error('Total exceeds supported range.')
    entry[k] = next
    records.set(source, entry)
  }
  if (!records.size) throw Error('Include one or more sales channels.')
  for (const [source, entry] of records) {
    const missing = balanceKeys.filter((key) => entry[key] === undefined)
    if (missing.length)
      throw Error(source + ' needs ' + missing.join(', ') + '. Enter zero for no activity.')
  }
  return Object.fromEntries(records) as Books
}
