import { demo, demoMonth, groups, offset, totals, type Row } from './data'

export const brands = [
  { id: 'native', name: 'Native' },
  { id: 'caskers', name: 'Caskers' },
]

// Keep the same calendar and channel schema for these two fictional scenarios.
// Brand-specific basket sizes, channel mix and acquisition costs drive the differences.
export function brandRows(month: string, id: string): Row[] {
  const rows = demo(month)
  if (id === 'native') return rows
  if (id !== 'caskers') throw new Error('Unknown demo brand')
  const promo = month === demoMonth
  const base = totals(rows).sales
  const target = promo
    ? 834600
    : month === offset(demoMonth, -1)
      ? 621700
      : Math.round(615000 * (1 + 0.09 * Math.sin(+month.slice(5) + 2)))
  const days = Array.from(new Set(rows.map((row) => row.date)))
  const weights = days.map((date, i) => {
    const wave = Math.sin(i * 1.33)
    const proportion = totals(rows.filter((row) => row.date === date)).sales / base
    return 0.66 * proportion + (0.34 + wave * 0.16) / days.length
  })
  const totalWeight = weights.reduce((sum, x) => sum + x, 0)
  const channels = ['Caskers.com', 'Gift orders', 'Corporate', 'Wholesale']
  const share = [0.55, 0.17, 0.15, 0.13]
  const result: Row[] = []
  let remaining = target
  days.forEach((date, i) => {
    const sales =
      i === days.length - 1 ? remaining : Math.round((target * weights[i]) / totalWeight)
    remaining -= sales
    let unassigned = sales
    channels.forEach((source, j) => {
      const wave = Math.cos((i + 2) * (j + 1))
      const net = j === 3 ? unassigned : Math.round(sales * (share[j] + wave * 0.013))
      unassigned -= net
      const discounts = Math.round(net * ((promo ? 0.14 : 0.04) + wave * 0.014))
      const refunds = Math.round(net * (0.05 + wave * 0.01))
      const orders = Math.round(net / (j === 3 ? 500 : 96 + wave * 5))
      result.push({
        date,
        source,
        gross: net + discounts + refunds,
        discounts,
        refunds,
        orders,
        cogs: Math.round(net * (0.42 + (j === 3 ? 0.09 : 0) + wave * 0.012)),
        fulfillment: Math.round(orders * 9.5),
        fees: Math.round(net * [0.03, 0.03, 0.02, 0.01][j]),
      })
    })
    const ads = (sales * 0.65 + (target / days.length) * 0.35) * (promo ? 0.31 : 0.22)
    ;['Meta Ads', 'Google Ads'].forEach((source, j) => {
      const mix = [0.38, 0.62]
      result.push({ date, source, ads: Math.round(ads * mix[j]) })
    })
    result.push({
      date,
      source: 'QuickBooks',
      overhead: Math.round(71500 / days.length),
      tax: Math.round(sales * 0.02),
    })
  })
  return result
}

export type ImportedStore = { id: string; name: string; rows: Row[] }

function period(rows: Row[]) {
  const data = totals(rows)
  const hasSales = rows.some((r) => r.gross !== undefined)
  return { data, hasRows: rows.length > 0, hasSales, hasMargin: hasSales && data.sales > 0 }
}

// An empty import list is distinct from the demo workspace. Never substitute
// other businesses for a store with no entries in either requested month.
export function portfolioFor(month: string, imported?: ImportedStore[]) {
  const previous = offset(month, -1)
  const sources =
    imported ??
    brands.map((b) => ({ ...b, rows: [...brandRows(month, b.id), ...brandRows(previous, b.id)] }))
  const byBrand = sources.map(({ id, name, rows: all }) => {
    const rows = all.filter((row) => row.date.startsWith(month + '-'))
    const before = all.filter((row) => row.date.startsWith(previous + '-'))
    const current = period(rows),
      last = period(before)
    return {
      id,
      name,
      rows,
      before,
      now: current.data,
      prior: last.data,
      current,
      last,
      comparable: current.hasMargin && last.hasMargin,
    }
  })
  const active = byBrand.filter((b) => b.current.hasRows || b.last.hasRows)
  const reporting = byBrand.filter((b) => b.current.hasRows)
  return {
    byBrand,
    // Calculate weighted ratios from combined transactions, never averaged percentages.
    now: totals(byBrand.flatMap((b) => b.rows)),
    prior: totals(byBrand.flatMap((b) => b.before)),
    reportingCount: reporting.length,
    hasSales: reporting.some((b) => b.current.hasSales),
    salesComplete: reporting.length > 0 && reporting.every((b) => b.current.hasSales),
    comparable: active.length > 0 && active.every((b) => b.comparable),
  }
}

export type Comparison = 'weekday' | 'week' | 'previous'
const earlier = (day: string, n: number) =>
  new Date(Date.parse(day) - 86400000 * n).toISOString().slice(0, 10)

export function dailyFor(rows: Row[], before: Row[], date: string, comparison: Comparison) {
  const currentRows = rows.filter((r) => r.date === date)
  const priorDates =
    comparison === 'weekday' ? [7, 14, 21, 28] : comparison === 'week' ? [1, 2, 3, 4, 5, 6, 7] : [1]
  const expected = priorDates.map((n) => earlier(date, n))
  const baselineRows = [...before, ...rows].filter((row) => expected.includes(row.date))
  const dates = Array.from(new Set(baselineRows.map((r) => r.date))).sort()
  const count = dates.length
  const now = totals(currentRows)
  const historical = totals(baselineRows)
  const prior = { ...historical }
  // AOV and margin are computed from the entire baseline to weight orders and revenue.
  if (count) {
    for (const key of Object.keys(prior) as Array<keyof typeof prior>) {
      if (key !== 'margin' && key !== 'aov') prior[key] /= count
    }
  }
  const currentGroups = groups(currentRows)
  const baselineGroups = groups(baselineRows)
  const channels = Array.from(new Set([...currentGroups, ...baselineGroups].map((r) => r.source)))
    .map((source) => {
      const sales = currentGroups.find((c) => c.source === source)?.sales ?? 0
      const average = count
        ? (baselineGroups.find((c) => c.source === source)?.sales ?? 0) / count
        : 0
      return { source, sales, average, delta: sales - average }
    })
    .filter((row) => row.sales || row.average)
    .sort((a, b) => Math.abs(b.delta) - Math.abs(a.delta))
  const refunds = now.gross ? (100 * now.refunds) / now.gross : 0
  const priorRefunds = prior.gross ? (100 * prior.refunds) / prior.gross : 0
  return { now, prior, channels, dates, refunds, priorRefunds, expected: expected.length }
}
