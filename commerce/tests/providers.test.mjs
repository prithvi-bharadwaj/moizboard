import test from 'node:test'
import assert from 'node:assert/strict'
import { sync, status, ask } from '../providers.mjs'

const env = {
  SHOPIFY_DOMAIN: 'example.myshopify.com',
  SHOPIFY_TOKEN: 'shop',
  WOO_URL: 'https://example.org',
  WOO_KEY: 'woo',
  WOO_SECRET: 'secret',
  STRIPE_KEY: 'stripe',
  META_ACCOUNT: '123',
  META_TOKEN: 'meta',
  GOOGLE_ACCESS_TOKEN: 'google',
  GOOGLE_CUSTOMER: '123',
  GOOGLE_DEVELOPER_TOKEN: 'secret',
  AMAZON_ACCESS_TOKEN: 'amazon',
  QBO_REALM_ID: '123',
  QBO_ACCESS_TOKEN: 'qb',
  QBO_ACCOUNT_MAP: '{"101":"overhead"}',
  ANTHROPIC_API_KEY: 'secret',
}
const month = '2026-11',
  date = '2026-11-01'
const mock = (t, body) =>
  t.mock.method(global, 'fetch', async (url, options) =>
    Response.json(await body(new URL(url), options)),
  )
const price = (amount) => ({ shopMoney: { amount, currencyCode: 'USD' } })
test('Shopify paginates, skips cancelled orders, and groups the rest by day', async (t) => {
  const order = {
    createdAt: date + 'T19:00:00Z',
    displayFinancialStatus: 'PAID',
    subtotalPriceSet: price('120.11'),
    totalDiscountsSet: price('3.00'),
    currentSubtotalPriceSet: price('117.61'),
  }
  const trace = mock(t, (url, options) => {
    const { after, filter } = JSON.parse(options.body).variables
    assert.match(filter, /2026-12-01/)
    return {
      data: {
        orders: {
          pageInfo: { hasNextPage: !after, endCursor: 'next' },
          nodes: [order, { ...order, cancelledAt: date }],
        },
      },
    }
  })
  assert.deepEqual(await sync(env, 'Shopify', month), [
    { date, source: 'Shopify', orders: 2, discounts: 6, refunds: 5, gross: 246.22 },
  ])
  assert.equal(trace.mock.callCount(), 2)
})
test('WooCommerce excludes shipping and tax', async (t) => {
  mock(t, () => [
    {
      date_created_gmt: date,
      status: 'completed',
      currency: 'USD',
      total: '40',
      total_tax: '3',
      shipping_total: '2',
      discount_total: '5',
      refunds: [{ total: '-2' }],
    },
  ])
  assert.deepEqual(await sync(env, 'WooCommerce', month), [
    { date, source: 'WooCommerce', orders: 1, gross: 40, discounts: 5, refunds: 2 },
  ])
})
test('Stripe only records fees, across all pages', async (t) => {
  mock(t, (u) => ({
    has_more: !u.searchParams.has('starting_after'),
    data: [{ currency: 'usd', fee: 127, amount: 4000, id: 'abc', created: Date.parse(date) / 1000 }],
  }))
  assert.deepEqual(await sync(env, 'Stripe', month), [{ date, source: 'Stripe', fees: 2.54 }])
})
test('Meta and Google spend have matching units', async (t) => {
  mock(t, (u) =>
    u.hostname === 'graph.facebook.com'
      ? { data: [{ account_currency: 'USD', spend: '24.50', date_start: date }] }
      : {
          results: [
            {
              customer: { currencyCode: 'USD' },
              segments: { date },
              metrics: { costMicros: '24500000' },
            },
          ],
        },
  )
  for (const source of ['Meta Ads', 'Google Ads'])
    assert.deepEqual(await sync(env, source, month), [{ date, source, ads: 24.5 }])
})
test('Amazon imports market totals and rejects non-USD', async (t) => {
  let currencyCode = 'USD'
  mock(t, () => ({
    payload: [
      {
        interval: date + 'T00:00:00Z--2026-11-02T00:00:00Z',
        orderCount: 12,
        totalSales: { amount: 234.5, currencyCode },
      },
    ],
  }))
  assert.deepEqual(await sync(env, 'Amazon', month), [
    { date, source: 'Amazon', orders: 12, gross: 234.5 },
  ])
  currencyCode = 'CAD'
  await assert.rejects(sync(env, 'Amazon', month), /USD/)
})
test('QuickBooks only imports mapped expense accounts once', async (t) => {
  const account = (id) => ({ type: 'Data', ColData: [{ id }, { value: '578.03' }] })
  mock(t, () => ({
    Header: { Currency: 'USD' },
    Rows: {
      Row: [
        {
          type: 'Section',
          Rows: { Row: [account('101'), account('102')] },
          Summary: { ColData: [{}, { value: '1156.06' }] },
        },
      ],
    },
  }))
  assert.deepEqual(await sync(env, 'QuickBooks', month), [
    { date: '2026-11-30', source: 'QuickBooks', overhead: 578.03 },
  ])
})
test('status conceals keys and Claude ignores non-text output blocks', async (t) => {
  assert.ok(!JSON.stringify(status(env)).includes('secret'))
  mock(t, () => ({ content: [{ type: 'other' }, { type: 'text', text: 'Sample answer' }] }))
  assert.equal(await ask(env, { question: 'How did we do?', report: {} }), 'Sample answer')
  await assert.rejects(sync(env, 'Unknown', month))
  await assert.rejects(sync(env, 'Stripe', '2026-00'))
})
