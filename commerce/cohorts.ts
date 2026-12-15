import { offset } from './data'

// Synthetic Shopify acquisition cohorts. Each buyer is assigned exactly one
// first product. Automatic-only buyers have no manual repeat in the window.
export const products = ['Body wash', 'Deodorant', 'Hand soap']
export type WindowDays = 30 | 60 | 90
export function cohort(month: string, windowDays: WindowDays) {
  const position = Number(month.slice(5)) - 1
  const buyers = [2000, 1200, 800]
  const manualRates = [42, [35, 38, 33, 37, 40, 41, 42, 32, 36, 39, 37, 38][position], 32]
  const autoRates = month.endsWith('-08') ? [14, 10, 10] : [6, 6, 6]
  const manualShare = windowDays === 30 ? 0.29 : windowDays === 60 ? 0.74 : 1
  const autoShare = windowDays === 30 ? 0.5 : windowDays === 60 ? 0.8 : 1
  const items = products.map((product, i) => ({
    product,
    buyers: buyers[i],
    manual: Math.round(((buyers[i] * manualRates[i]) / 100) * manualShare),
    auto: Math.round(((buyers[i] * autoRates[i]) / 100) * autoShare),
  }))
  return {
    month,
    items,
    ...items.reduce(
      (t, r) => ({ buyers: t.buyers + r.buyers, manual: t.manual + r.manual, auto: t.auto + r.auto }),
      { buyers: 0, manual: 0, auto: 0 },
    ),
  }
}
export function matureCohorts(month: string, days: WindowDays) {
  // Start with the newest acquisition month whose last day has a full window.
  let n = 1
  const last = (m: string) => Date.parse(offset(m, 1) + '-01')
  while (last(month) - last(offset(month, -n)) < days * 86400000) n++
  return Array.from({ length: 6 }, (_, i) => cohort(offset(month, -n - i), days))
}
