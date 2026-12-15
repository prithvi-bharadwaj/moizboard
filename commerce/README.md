# Moizboard

[Public dashboard](https://moiz.prithvibharadwaj.com) · [Watch the walkthrough](https://moiz.prithvibharadwaj.com/?watch=1) · [Vertical video](https://moiz.prithvibharadwaj.com/moizboard-vertical.mp4)

Moizboard is a USD reporting app. The public demo ships fictional numbers for Native and Caskers and prerecorded Claude analyses. The local server supports private imports and live Claude requests.

From the repository root with Node 22.14 or later, run `npm ci` if dependencies are missing, then `npm run commerce`. Open http://127.0.0.1:5178. Use the URL printed by Vite if the port is occupied.

- **Review the demo.** Select a KPI to chart it. Change periods with the month picker. Select a sales channel or open Monthly P&L and expand line items. Export saves the current and previous monthly statements as a CSV. The export always covers the whole store.
- **Share a sample.** Run `npm run demo:commerce` to generate `commerce/dist/Moizboard.html`. Open the file directly in a browser. It contains sample data, bundled assets and one recorded Claude answer. No credentials, server or network access are needed. Changes are temporary.
- **Check the app.** Run `npm run test:commerce` for adapter fixtures and Chrome tests. Run `npm run build:commerce` for type checking and a static build. Building clears the dist folder, so generate the portable file last. Static hosting alone cannot run the provider API.

## Operating workflow

- **Daily brief** opens the latest recorded date. Compare it against the same weekday over four weeks, the previous seven days or yesterday. Copy the briefing to share manually. There is no recurring notification service.
- **Portfolio** ranks brands by sales, net profit, margin or contribution. In the local app use the workspace switcher to add stores. Imports apply to the active store. Configure credentials for that store before syncing. A server process uses one set of provider credentials at a time. Use CSV for additional stores. Missing periods are flagged. Brands with different currencies require prior conversion.
- **Monthly close** compares each sales source with ledger net sales and checks bank deposits against net sales less withheld fees, plus opening unsettled balances less ending unsettled balances. Enter controls manually or import CSV with columns `date,source,type,amount`. Use `ledger`, `bank`, `withheld`, `opening`, and `ending` as types. Use one opening and ending balance per source and the dates of the active month. Other amounts are totaled. The example $4,820 Amazon payout arrives December 2. Apply the timing adjustment to reconcile November without changing profit. Export the support schedule with the P&L. No direct bank connection or accounting write-back is assumed.
- **Inventory** forecasts 13 weeks. Enter starting cash and SKU assumptions and change demand or rush freight to see the cash impact. The model assumes upfront PO payments, immediate receipts, and no opening orders. It places no orders.
- **Retail** compares units per active store per week, trade discounts, returns, fees and contribution. Sample allocations tie to the wholesale line. Imported stores require manual point-of-sale counts. Supply scenario edits last until the report is closed.

## Connect accounts

Set only the variables needed in `commerce/.env.local` or the server environment, then restart the server. Use credentials authorized for the merchant with the smallest read permissions available. Never prefix secrets with VITE_. Use the loopback server locally. This prototype has no user authentication, credential refresh, scheduled sync or hosted database. Replace expiring tokens manually.

| Source | Server variables | Reporting scope |
| --- | --- | --- |
| [Shopify](https://shopify.dev/docs/api/admin-graphql/latest/queries/orders) | SHOPIFY_DOMAIN, SHOPIFY_TOKEN | Use the store.myshopify.com domain and Admin API order read access. Older orders may require additional access. Paid and refunded order subtotals, excluding test and cancelled orders. |
| [Amazon US](https://developer-docs.amazon.com/sp-api/reference/getordermetrics) | AMAZON_ACCESS_TOKEN | Selling Partner API access token for sales metrics. Daily order counts and total sales. Verify the sales basis and add missing discounts, refunds and fees separately. |
| [WooCommerce](https://woocommerce.github.io/woocommerce-rest-api-docs/#list-all-orders) | WOO_URL, WOO_KEY, WOO_SECRET | HTTPS site root, consumer key and secret with order read access. Processing, completed and refunded orders. |
| [Meta Ads](https://developers.facebook.com/docs/marketing-api/insights/) | META_ACCOUNT, META_TOKEN | Ad account ID and Insights read access. Daily account spend. |
| [Google Ads](https://developers.google.com/google-ads/api/rest/examples) | GOOGLE_CUSTOMER, GOOGLE_ACCESS_TOKEN, GOOGLE_DEVELOPER_TOKEN | Numeric customer ID without hyphens, OAuth access token and developer token. Set GOOGLE_MANAGER for a manager login ID. Daily customer spend. |
| [Stripe](https://docs.stripe.com/api/balance_transactions/list) | STRIPE_KEY | Read access to balance transactions. Imports the fee field only. Reconcile standalone fees separately. |
| [QuickBooks Online](https://static.developer.intuit.com/output_html/qbo/docs/workflows/run-reports.html) | QBO_REALM_ID, QBO_ACCESS_TOKEN, QBO_ACCOUNT_MAP | Company ID, accounting access token and a JSON map of expense account IDs to fields. Only the mapped detail rows of the accrual P&L are imported, dated to month end. |
| [Claude](https://platform.claude.com/docs/en/api/messages/create) | ANTHROPIC_API_KEY | Optional CLAUDE_MODEL overrides claude-haiku-5-5. Explicit questions send report and source totals, changes, missing fields and recent chat context to Anthropic. API usage may incur charges. Overview insights are calculated locally. |

Example map for QuickBooks, using fictitious IDs

```dotenv
QBO_ACCOUNT_MAP='{"101":"cogs","102":"fulfillment","103":"overhead","104":"tax"}'
```

Use your actual IDs. Avoid mapping expenses already covered by another sync. API version overrides are SHOPIFY_VERSION, GOOGLE_VERSION and META_VERSION.

In **Integrations**, choose a provider or sync all configured accounts. A configured status only confirms environment variables are present. Review the batch and save it. Fetch the comparison month separately. Saving replaces each matching source and month, including any previous CSV entries under that same name. A failed batch leaves saved data unchanged. Imported daily totals live in the current browser's local storage. Keep original reports for recovery and switch between demo and imported data via the workspace menu.

## Reconciliation

Use **Import CSV** for TikTok Shop, wholesale, fulfillment or any other system. Download the template and replace the examples. Include date (YYYY-MM-DD), source and at least one value. Use plain positive USD amounts with up to two decimals, integer order counts and no thousands separators. Use a separate source name for supplementary costs. Confirm marketplaces also imported into Shopify are counted once.

Net sales equal gross sales less discounts and refunds. Gross profit subtracts product costs. Contribution profit also deducts fulfillment, fees and ads. Net profit then subtracts overhead, interest and tax. Missing fields count as zero. Review incomplete periods and cost coverage before relying on profit or asking Claude to interpret results.

Order-based sources use UTC order dates, including later refund adjustments. Shopify returns are estimated from subtotal changes. WooCommerce refunds may include tax or shipping. Ad accounts use their reporting dates. The daily chart places monthly entries on the recorded date. Channel statements only cover directly assigned amounts. This management report requires reconciliation against settlements and the accounting ledger before closing a month.

## Assets

Brand marks from [SVGL](https://svgl.app/) and [Simple Icons](https://simpleicons.org/). Interface icons from Lucide. Typography uses Inter. The demo implies no endorsement.

## Public demo

[Open Moizboard](https://moiz.prithvibharadwaj.com) for the Native and Caskers demo with fictional figures. This is a separate static build with sample data and three recorded, edited Claude analyses. It ships no account credentials, personal portrait, import workflow or live Claude endpoint.

Build from the root with `MOIZBOARD_ORIGIN=https://moiz.prithvibharadwaj.com npm run showcase:commerce` and serve only `commerce/dist/showcase` at the root of the demo host. Use the production origin for absolute social preview links. Run this after any regular builds because those clear the output folder. Share uses the phone share sheet when available and copies a URL on desktop. Shared URLs encode view choices only. Example paths include `/?view=retention&auto=off`, `/?view=profit` and `/?view=marketing&spend=20`.

The cohort view uses illustrative Shopify buyer counts, separate from the daily financial summary. Each first-time buyer has one first product and appears once in a window, with a manual reorder taking precedence over an automatic renewal. Each cohort must have reached the chosen age by report month end. Production retention would require deduplicated, privacy-preserving customer and order history, subscription renewal events and agreed cancellation and refund rules.

The change in contribution is decomposed into the change in order count at the prior contribution per order plus the change in contribution per order at current volume. Subtract changes in overhead and interest and tax to arrive at the change in net profit. The Meta sensitivity model holds sales and all other costs constant.
