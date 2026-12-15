export const showcase = import.meta.env?.MODE === 'showcase'
export const portable = showcase || import.meta.env?.MODE === 'portable'
export const fields = [
  'gross',
  'discounts',
  'refunds',
  'orders',
  'cogs',
  'fulfillment',
  'fees',
  'ads',
  'overhead',
  'tax',
] as const
export const labels = {
  gross: 'Gross sales',
  discounts: 'Discounts',
  refunds: 'Returns & refunds',
  sales: 'Net sales',
  orders: 'Orders',
  aov: 'Avg. order value',
  cogs: 'Cost of goods sold',
  grossProfit: 'Gross profit',
  fulfillment: 'Shipping & fulfillment',
  fees: 'Processing & platform fees',
  ads: 'Ad spend',
  contribution: 'Contribution profit',
  overhead: 'Operating expenses',
  tax: 'Interest & taxes',
  profit: 'Net profit',
  margin: 'Net margin',
}
export type Metric = keyof typeof labels
export type Field = (typeof fields)[number]
export type Row = { date: string; source: string } & Partial<Record<Field, number>>
export const costs: Field[] = ['cogs', 'fulfillment', 'fees', 'ads', 'overhead', 'tax']
export const statement: Metric[] = [
  'gross',
  'discounts',
  'refunds',
  'sales',
  'cogs',
  'grossProfit',
  'fulfillment',
  'fees',
  'ads',
  'contribution',
  'overhead',
  'tax',
  'profit',
  'margin',
]
export const logos: Record<string, string> = {
  QuickBooks: 'qbo',
  Shopify: 'shopify',
  Amazon: 'amazon',
  'TikTok Shop': 'tiktok',
  'Meta Ads': 'meta',
  'Google Ads': 'google',
  'TikTok Ads': 'tiktok',
  Stripe: 'stripe',
  Claude: 'claude',
}
export const palette = [
  '#f96832',
  '#7166e5',
  '#2eb398',
  '#f6bb46',
  '#568ae5',
  '#e978ab',
  '#925628',
  '#6b7385',
]
export const money = (n: number, digits = 0) =>
  n.toLocaleString('en-US', {
    style: 'currency',
    currency: 'USD',
    maximumFractionDigits: digits,
    minimumFractionDigits: digits,
  })
export const format = (k: Metric, n: number) =>
  k === 'margin'
    ? n.toFixed(1) + '%'
    : k === 'orders'
      ? n.toLocaleString('en-US')
      : money(n, k === 'aov' ? 2 : 0)
export const pct = (a: number, b: number) => (b ? ((a - b) / Math.abs(b)) * 100 : null)
export const monthName = (m: string, short = false) =>
  new Date(m + '-01T12:00').toLocaleString(
    'en-US',
    short ? { month: 'short' } : { month: 'long', year: 'numeric' },
  )
export const offset = (m: string, n: number) =>
  new Date(Date.UTC(+m.slice(0, 4), +m.slice(5) - 1 + n, 1)).toISOString().slice(0, 7)
export const days = (m: string) => new Date(+m.slice(0, 4), +m.slice(5), 0).getDate()
export const dateKey = (m: string, i: number) => m + '-' + String(i + 1).padStart(2, '0')
export const demoMonth = '2026-11'
export function totals(rows: Row[]) {
  const t = Object.fromEntries(
    fields.map((k) => [k, rows.reduce((sum, r) => sum + Math.round((r[k] || 0) * 100), 0) / 100]),
  ) as Record<Metric, number>
  const round = (n: number) => Math.round(n * 100) / 100
  t.sales = round(t.gross - t.discounts - t.refunds)
  t.grossProfit = round(t.sales - t.cogs)
  t.contribution = round(t.grossProfit - t.fulfillment - t.fees - t.ads)
  t.profit = round(t.contribution - t.overhead - t.tax)
  t.margin = t.sales ? (t.profit / t.sales) * 100 : 0
  t.aov = t.orders ? round(t.sales / t.orders) : 0
  return t
}
export function groups(rows: Row[]) {
  const map = new Map<string, Row[]>()
  for (const r of rows) {
    if (!map.has(r.source)) map.set(r.source, [])
    map.get(r.source)!.push(r)
  }
  return [...map].map(([source, data]) => ({ source, ...totals(data) }))
}
// Fixed November / October series keep the demo reproducible across browsers.
export function demo(m: string): Row[] {
  let seed = Number(m.replace('-', ''))
  const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647
  const nov = m === demoMonth,
    oct = m === '2026-10'
  const curve = nov
    ? [
        27, 31, 29, 41, 36, 33, 37, 32, 25, 29, 39, 44, 38, 40, 35, 41, 47, 43, 32, 35, 39, 48, 44, 52,
        49, 58, 84, 71, 60, 76,
      ]
    : oct
      ? [
          18, 24, 21, 29, 28, 31, 23, 26, 22, 24, 32, 31, 28, 24, 29, 34, 29, 33, 28, 23, 31, 34, 38,
          33, 39, 43, 48, 40, 35, 44, 36,
        ]
      : Array.from({ length: days(m) }, () => 20 + random() * 20)
  const target = nov ? 1284632 : oct ? 1049325 : Math.round(760000 + random() * 290000)
  const total = curve.reduce((a, b) => a + b)
  const rows: Row[] = []
  const shares = nov ? [0.542, 0.247, 0.132, 0.079] : [0.566, 0.259, 0.093, 0.082]
  let remainder = target
  curve.forEach((v, i) => {
    const date = dateKey(m, i)
    const net = i === curve.length - 1 ? remainder : Math.round((target * v) / total)
    remainder -= net
    let left = net
    ;['Shopify', 'Amazon', 'TikTok Shop', 'Wholesale'].forEach((source, j) => {
      const sales = j === 3 ? left : Math.round(net * (shares[j] + (random() - 0.5) * 0.034))
      left -= sales
      const refunds = Math.round(sales * random() * 0.062)
      const discounts = Math.round(sales * (nov ? 0.085 : 0.054) * random())
      const orders = Math.round(
        (sales / (j === 3 ? 450 : 59 + j * 9 + random() * 12)) * (nov ? 1.036 : 1),
      )
      rows.push({
        source,
        date,
        gross: sales + discounts + refunds,
        discounts,
        refunds,
        orders,
        cogs: Math.round(sales * (0.302 + random() * 0.043 + j * 0.018)),
        fulfillment: Math.round(orders * (4.7 + random() * 2)),
        fees: Math.round(sales * [0.03, 0.126, 0.059, 0.01][j]),
      })
    })
    ;['Meta Ads', 'Google Ads', 'TikTok Ads'].forEach((source, j) =>
      rows.push({
        source,
        date,
        ads: Math.round(
          (net * 0.61 + (target / curve.length) * 0.39) *
            (nov ? 0.242 : 0.248) *
            [0.573, 0.281, 0.146][j] *
            (0.86 + random() * 0.28),
        ),
      }),
    )
    rows.push({
      source: 'QuickBooks',
      date,
      overhead: Math.round((nov ? 128500 : 112800) / curve.length),
      tax: Math.round(net * 0.039),
    })
  })
  return rows
}
export const csvHeader = ['date', 'source', ...fields].join(',')
export function parseCSV(text: string) {
  const lines = text
    .trim()
    .split(/\r?\n/)
    .filter((s) => s.trim())
  if (lines.length < 2) throw Error('Include headers and at least one data row.')
  const names = lines
    .shift()!
    .toLowerCase()
    .split(',')
    .map((s) => s.trim().replace(/^"|"$/g, ''))
  if (
    new Set(names).size !== names.length ||
    !names.includes('date') ||
    !names.includes('source') ||
    names.some((k) => !csvHeader.split(',').includes(k))
  )
    throw Error('Use the column names in the template. Date and source are required.')
  return lines.map((line, index) => {
    const cells = line.split(',').map((s) => s.trim().replace(/^"|"$/g, ''))
    const get = (k: string) => cells[names.indexOf(k)]
    const date = get('date'),
      source = get('source')
    const issue = () =>
      Error(
        'Check row ' + (index + 2) + '. Use YYYY-MM-DD, a source name, and plain nonnegative numbers.',
      )
    if (
      names.length !== cells.length ||
      !/^20\d\d-\d\d-\d\d$/.test(date) ||
      !Number.isFinite(Date.parse(date)) ||
      new Date(date).toISOString().slice(0, 10) !== date ||
      !source ||
      !/^[\p{L}\d][\p{L}\d &.'()_\/-]{0,60}$/u.test(source)
    )
      throw issue()
    const row: Row = { date, source }
    for (const key of fields) {
      const raw = get(key)
      if (!raw) continue
      if (
        !/^\d+(\.\d{1,2})?$/.test(raw) ||
        Number(raw) > 1e10 ||
        (key === 'orders' && !Number.isInteger(+raw))
      )
        throw issue()
      row[key] = +raw
    }
    if (Object.keys(row).length === 2) throw issue()
    return row
  })
}
export function replaceMonths(rows: Row[], incoming: Row[]) {
  const keys = new Set(incoming.map((r) => r.date.slice(0, 7) + r.source))
  return [...rows.filter((r) => !keys.has(r.date.slice(0, 7) + r.source)), ...incoming]
}
export function download(filename: string, content: string) {
  const url = URL.createObjectURL(new Blob([content], { type: 'text/csv;charset=utf-8' }))
  const a = document.createElement('a')
  a.href = url
  a.download = filename
  a.click()
  setTimeout(() => URL.revokeObjectURL(url), 5000)
}

export function reportForClaude(rows: Row[], before: Row[]) {
  const current = totals(rows),
    prior = totals(before)
  const priorSources = groups(before)
  const changes = (now: Record<Metric, number>, then: Record<Metric, number>) =>
    Object.fromEntries(
      (Object.keys(labels) as Metric[]).map((k) => [k, Number((now[k] - then[k]).toFixed(2))]),
    )
  const sources = groups(rows).map((s) => {
    const old = priorSources.find((o) => o.source === s.source)
    return { ...s, change: old ? changes(s, old) : null }
  })
  return {
    current,
    sources,
    prior: before.length ? prior : null,
    priorSources,
    change: before.length ? changes(current, prior) : null,
    unreported: fields.filter((k) => !rows.some((row) => row[k] !== undefined)),
    priorUnreported: fields.filter((k) => !before.some((row) => row[k] !== undefined)),
  }
}
