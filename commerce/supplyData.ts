import { days, offset, totals, groups, type Row } from './data'
import { products } from './cohorts'

export type Stock = {
  name: string
  onHand: number
  daily: number
  lead: number
  cost: number
}
type Order = { day: number; arrival: number; quantity: number; cost: number; rush: number }
const round = (x: number) => Math.round(x * 100) / 100

export function supplyDate(month: string, day: number) {
  const date = new Date(offset(month, 1) + '-01T12:00:00Z')
  date.setUTCDate(day + 1)
  return date.toLocaleString('en-US', { month: 'short', day: 'numeric', timeZone: 'UTC' })
}

// Sample monthly product volumes reconcile to reported COGS before unit rounding.
export function sampleStock(rows: Row[], month: string, brand = 'latherfield'): Stock[] {
  const dailyCost = totals(rows).cogs / days(month)
  const cedar = brand === 'cedarvale'
  const sol = brand === 'solmere'
  const assortment = cedar
    ? ['Cleanser', 'Serum', 'Moisturizer']
    : sol
      ? ['Shampoo', 'Conditioner', 'Hair oil']
      : products
  const coverage = cedar ? [13, 29, 44] : sol ? [33, 27, 16] : [38, 12, 56]
  return assortment.map((name, i) => {
    const cost = (cedar ? [6.25, 8.4, 7.1] : sol ? [7.5, 7, 9.2] : [5.4, 3.2, 3.6])[i]
    const daily = Math.max(1, Math.round((dailyCost * [0.5, 0.32, 0.18][i]) / cost))
    return { name, daily, onHand: daily * coverage[i], cost, lead: [21, 18, 24][i] }
  })
}

export const horizon = 91
// With weekly safety stock and a four-week replenishment cycle, a PO covers
// 35 days from receipt. Stock lost before delivery does not become a backlog.
export function planStock(sku: Stock, demand: number, expedite: boolean) {
  const rate = Math.max(1, Math.round(sku.daily * (1 + demand / 100)))
  const cover = Math.floor(sku.onHand / rate)
  const first = Math.max(0, cover - sku.lead - 7)
  const rush = expedite && cover < Math.min(sku.lead, horizon) && sku.lead > 7
  const arrival = first + (rush ? 7 : sku.lead)
  const gap = Math.max(0, rate * Math.min(arrival, horizon) - sku.onHand)
  // A first shipment by air must last until the next standard delivery.
  // In particular a long-lead order can never be placed before day zero.
  const buffer = Math.max(0, sku.lead - arrival - 28)
  const quantity = rate * (35 + buffer) - Math.max(0, sku.onHand - rate * arrival)
  const orders: Order[] = []
  for (let i = 0; ; i++) {
    const due = arrival + 28 * i + (i ? buffer : 0)
    const day = i === 0 ? first : due - sku.lead
    if (day >= horizon) break
    const units = i === 0 ? quantity : rate * 28
    const freight = rush && i === 0 ? round(units * sku.cost * 0.12) : 0
    orders.push({
      day,
      arrival: due,
      quantity: units,
      cost: round(units * sku.cost + freight),
      rush: freight,
    })
  }
  return { ...sku, rate, cover, orders, gap, arrival, first, value: round(sku.onHand * sku.cost) }
}

export function forecast(
  rows: Row[],
  month: string,
  stock: Stock[],
  opening: number,
  demand: number,
  expedite: boolean,
) {
  const business = totals(rows)
  const plans = stock.map((s) => planStock(s, demand, expedite)).sort((a, b) => a.cover - b.cover)
  const totalStock = round(plans.reduce((s, p) => s + p.value, 0))
  const payments = Array<number>(horizon).fill(0)
  const receipts = plans.map((p) => {
    const units = Array<number>(horizon).fill(0)
    for (const o of p.orders) {
      payments[o.day] += o.cost
      if (o.arrival < horizon) units[o.arrival] += o.quantity
    }
    return units
  })
  const quantities = plans.map((p) => p.onHand)
  const dailyCost = stock.reduce((s, p) => s + p.daily * p.cost, 0)
  const fixed = (business.ads + business.overhead + business.tax) / days(month)
  const proceeds = dailyCost
    ? (business.sales - business.fulfillment - business.fees) / days(month) / dailyCost
    : 0
  let cash = round(opening)
  const balances = [cash]
  let low = { day: 0, value: cash }
  let lost = 0
  for (let day = 0; day < horizon; day++) {
    cash = round(cash - payments[day])
    if (cash < low.value) low = { day, value: cash }
    let soldCost = 0
    plans.forEach((p, i) => {
      quantities[i] += receipts[i][day]
      const sold = Math.min(quantities[i], p.rate)
      quantities[i] -= sold
      soldCost += sold * p.cost
      lost += p.rate - sold
    })
    cash = round(cash + soldCost * proceeds - fixed)
    if (cash < low.value) low = { day, value: cash }
    balances.push(cash)
  }
  return {
    plans,
    totalStock,
    opening,
    balances,
    low,
    closing: cash,
    lost,
    payments,
    cashNeeded: round(payments.reduce((a, b) => a + b, 0)),
  }
}

type Retailer = { name: string; row: Row; stores?: number; units?: number }
export function retailAccounts(rows: Row[], sample: boolean, brand = 'latherfield'): Retailer[] {
  if (!sample)
    return groups(rows)
      .filter((r) => r.gross || r.refunds || r.discounts)
      .map((row) => ({ name: row.source, row: { ...row, date: '' } }))
  const w = totals(rows.filter((r) => r.source === 'Wholesale'))
  // Allocate each expense independently. The final account absorbs cent rounding.
  const split = (amount: number, a: number, b: number) => {
    const cents = Math.round(amount * 100),
      x = Math.round(cents * a),
      y = Math.round(cents * b)
    return [x / 100, y / 100, (cents - x - y) / 100]
  }
  const sales = split(w.gross, 0.51, 0.31)
  const orderA = Math.round(w.orders * 0.51),
    orderB = Math.round(w.orders * 0.31)
  const orders = [orderA, orderB, w.orders - orderA - orderB]
  const prices =
    brand === 'cedarvale' ? [14.5, 12, 16] : brand === 'solmere' ? [17, 14, 19] : [11.5, 9.4, 13.2]
  const doors =
    brand === 'cedarvale' ? [110, 79, 52] : brand === 'solmere' ? [88, 58, 54] : [145, 86, 67]
  return ['Goodgrove', 'Wellspring', 'Juniper'].map((name, i) => ({
    name,
    stores: doors[i],
    units: Math.round(sales[i] / prices[i]),
    row: {
      date: '',
      source: name,
      gross: sales[i],
      orders: orders[i],
      discounts: split(w.discounts, 0.4, 0.24)[i],
      refunds: split(w.refunds, 0.32, 0.26)[i],
      fees: split(w.fees, 0.44, 0.32)[i],
      cogs: split(w.cogs, 0.505, 0.31)[i],
      fulfillment: split(w.fulfillment, 0.49, 0.29)[i],
    },
  }))
}
export function retailMetrics(accounts: Retailer[], month: string, reduction: number) {
  const financials = totals(accounts.map((a) => a.row))
  const reported = accounts.length > 0 && accounts.every((a) => a.stores && a.units !== undefined)
  const stores = reported ? accounts.reduce((s, a) => s + a.stores!, 0) : 0
  const units = reported ? accounts.reduce((s, a) => s + a.units!, 0) : 0
  const velocity = stores ? ((units / stores) * 7) / days(month) : null
  const deductions = round(financials.refunds + financials.discounts + financials.fees)
  const gain = round((financials.discounts * reduction) / 100)
  const projected = round(financials.contribution + gain)
  return {
    ...financials,
    velocity,
    stores,
    units,
    deductions,
    gain,
    projected,
    contributionMargin: financials.sales ? (financials.contribution / financials.sales) * 100 : null,
  }
}
