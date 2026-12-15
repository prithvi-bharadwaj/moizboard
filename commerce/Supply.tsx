import { useId, useState } from 'react'
import { ChevronRight, Warehouse, Store, Plus, X } from 'lucide-react'
import { money, monthName, totals } from './data'
import {
  forecast,
  horizon,
  retailAccounts,
  retailMetrics,
  sampleStock,
  supplyDate,
  type Stock,
} from './supplyData'
import type { Report } from './reports'
import './supply.css'

type Props = { report: Report; sample: boolean; brand?: string }
const count = (n: number) => n.toLocaleString('en-US')
const margin = (n: number | null) => (n === null ? '—' : n.toFixed(1) + '%')
const fmt = (n: number | null) => (n === null ? '—' : n.toFixed(1))

function Figures({ items }: { items: [string, string, string][] }) {
  return (
    <div className="sp-stats">
      {items.map(([title, value, note]) => (
        <div className="panel" key={title}>
          <span>{title}</span>
          <strong>{value}</strong>
          <small>{note}</small>
        </div>
      ))}
    </div>
  )
}

function Cash({ plan, month }: { plan: ReturnType<typeof forecast>; month: string }) {
  const id = useId()
  const [day, setDay] = useState(horizon)
  const min = Math.min(0, plan.low.value)
  const max = Math.max(...plan.balances, 0)
  const y = (n: number) => 10 + 138 * (1 - (n - min) / (max - min || 1))
  const x = (day: number) => (day / horizon) * 500
  const line = plan.balances.map((v, i) => (i ? 'L' : 'M') + x(i) + ' ' + y(v)).join(' ')
  const point = (e: React.PointerEvent<SVGSVGElement>) => {
    const rect = e.currentTarget.getBoundingClientRect()
    setDay(
      Math.max(1, Math.min(horizon, Math.round(((e.clientX - rect.left) / rect.width) * horizon))),
    )
  }
  return (
    <section className="sp-cash panel">
      <h2>13-week cash forecast</h2>
      <div className="sp-balance">
        <strong>{money(plan.balances[day])}</strong> <span>{supplyDate(month, day - 1)} close</span>
      </div>
      <svg
        role="slider"
        tabIndex={0}
        aria-label="Daily closing cash"
        aria-valuemin={1}
        aria-valuemax={horizon}
        aria-valuenow={day}
        aria-valuetext={supplyDate(month, day - 1) + ' ' + money(plan.balances[day])}
        viewBox="0 0 500 156"
        preserveAspectRatio="none"
        onPointerDown={point}
        onPointerMove={point}
        onPointerLeave={(e) => {
          if (e.pointerType === 'mouse') setDay(horizon)
        }}
        onKeyDown={(e) => {
          if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') {
            e.preventDefault()
            setDay(Math.min(horizon, Math.max(1, day + (e.key === 'ArrowRight' ? 1 : -1))))
          }
        }}
      >
        <defs>
          <linearGradient id={id} x1="0" y1="0" x2="0" y2="1">
            <stop stopColor="#159675" stopOpacity=".25" />
            <stop offset="1" stopColor="#159675" stopOpacity="0" />
          </linearGradient>
        </defs>
        {[10, 56, 102, 148].map((level) => (
          <line
            x1="0"
            x2="500"
            y1={level}
            y2={level}
            stroke="#e1e4e2"
            strokeDasharray="4 5"
            key={level}
          />
        ))}
        <path d={line + 'L500 148H0Z'} fill={'url(#' + id + ')'} />
        {min < 0 && (
          <line x1="0" x2="500" y1={y(0)} y2={y(0)} stroke="#d7462e" strokeDasharray="5 4" />
        )}
        <path
          d={line}
          stroke="#138b72"
          strokeWidth="2.5"
          vectorEffect="non-scaling-stroke"
          fill="none"
          strokeLinejoin="round"
        />
        <line
          x1={x(day)}
          x2={x(day)}
          y1={y(plan.balances[day])}
          y2="148"
          stroke="#138b72"
          strokeDasharray="3 4"
        />
        <circle
          cx={x(day)}
          cy={y(plan.balances[day])}
          r="5.8"
          stroke="white"
          strokeWidth="2"
          fill="#138b72"
        />
      </svg>
      <div className="sp-ticks">
        {[0, 30, 60, 90].map((n) => (
          <span key={n}>{supplyDate(month, n)}</span>
        ))}
      </div>
      <div className="sp-line">
        <span>PO payments · 13 weeks</span>
        <b>{money(plan.cashNeeded)}</b>
      </div>
    </section>
  )
}

const blank = (): Stock => ({ name: '', onHand: 0, cost: 0, daily: 0, lead: 0 })
function StockForm({
  initial,
  opening,
  save,
}: {
  initial: Stock[]
  opening: number
  save: (stock: Stock[], cash: number) => void
}) {
  const [draft, setDraft] = useState(() => (initial.length ? initial : [blank()]))
  return (
    <details open={!initial.length} className="panel sp-setup">
      <summary>
        <Warehouse size={18} />
        {initial.length ? 'Edit planning inputs' : 'Set opening cash and inventory'}{' '}
        <ChevronRight size={17} />
      </summary>
      <form
        onSubmit={(e) => {
          e.preventDefault()
          const form = new FormData(e.currentTarget)
          const items = draft.map((_, i) => ({
            name: String(form.get('name' + i)).trim(),
            daily: Number(form.get('daily' + i)),
            onHand: Number(form.get('onHand' + i)),
            lead: Number(form.get('lead' + i)),
            cost: Number(form.get('cost' + i)),
          }))
          save(items, Number(form.get('cash')))
          e.currentTarget.closest('details')!.open = false
        }}
      >
        <p>
          Enter every product in the sales mix. Use remaining stock at month end, landed cost per
          unit and average units sold per day. The model supports suppliers delivering in 1–365
          days.
        </p>
        <label>
          Opening cash ($)
          <input
            type="number"
            required
            name="cash"
            step=".01"
            defaultValue={initial.length ? opening : ''}
          />
        </label>
        {draft.map((r, i) => (
          <fieldset key={i}>
            <legend>Product {i + 1}</legend>
            <label>
              Product
              <input
                name={'name' + i}
                required
                pattern=".*\S.*"
                maxLength={36}
                defaultValue={r.name}
              />
            </label>
            {(
              [
                ['onHand', 'Stock', 0],
                ['cost', 'Unit cost ($)', 0.01],
                ['daily', 'Units / day', 1],
                ['lead', 'Lead days', 1],
              ] as const
            ).map(([key, label, min]) => (
              <label key={key}>
                {label}
                <input
                  type="number"
                  required
                  name={key + i}
                  step={key === 'cost' ? 0.01 : 1}
                  min={min}
                  max={key === 'lead' ? 365 : 100000000}
                  defaultValue={r.name ? r[key] : ''}
                />
              </label>
            ))}
            {i === draft.length - 1 && i > 0 && (
              <button
                type="button"
                className="icon"
                aria-label="Remove last product"
                onClick={() => setDraft(draft.slice(0, -1))}
              >
                <X size={16} />
              </button>
            )}
          </fieldset>
        ))}
        <div className="sp-buttons">
          <button type="button" className="btn" onClick={() => setDraft([...draft, blank()])}>
            <Plus size={15} />
            Add product
          </button>
          <button className="btn dark">Update plan</button>
        </div>
      </form>
    </details>
  )
}

export function Inventory(props: Props) {
  return (
    <Planner
      key={props.report.month + props.brand + props.sample + totals(props.report.rows).sales}
      {...props}
    />
  )
}

function Planner({ report: { month, rows }, sample, brand }: Props) {
  const [stock, setStock] = useState(() => (sample ? sampleStock(rows, month, brand) : []))
  const [opening, setOpening] = useState(sample ? (brand === 'caskers' ? 245000 : 385000) : 0)
  const [demand, setDemand] = useState(0)
  const [rush, setRush] = useState(false)
  const setup = (
    <StockForm
      initial={stock}
      opening={opening}
      save={(items, cash) => {
        setStock(items)
        setOpening(cash)
        setRush(false)
        setDemand(0)
      }}
    />
  )
  if (!stock.length) return <div className="supply-planner">{setup}</div>
  const plan = forecast(rows, month, stock, opening, demand, rush)
  const base = rush ? forecast(rows, month, stock, opening, demand, false) : plan
  const risk = base.plans.find((s) => s.gap > 0 && s.lead > 7)
  const fee = plan.plans.reduce((s, p) => s + (p.orders[0]?.rush || 0), 0)
  const gap = plan.plans.find((s) => s.gap > 0)
  const date = (day: number) => supplyDate(month, day)
  const shortage = !!gap
  return (
    <div className="supply-planner">
      <Figures
        items={[
          [
            'Cash in stock',
            money(plan.totalStock),
            count(stock.reduce((sum, s) => sum + s.onHand, 0)) + ' units on hand',
          ],
          [
            'Unfilled demand',
            count(plan.lost),
            shortage ? 'Units at risk · 13 weeks' : 'Units · 13 weeks',
          ],
          [
            'Lowest cash',
            money(plan.low.value),
            date(plan.low.day) +
              (plan.low.value < 0 ? ' · funding gap' : ' · includes PO payments'),
          ],
        ]}
      />
      <div className="sp-grid">
        <section className="panel sp-action">
          <div className={'sp-status ' + (shortage ? 'sp-warn' : '')}>
            {shortage ? 'Stockout risk' : 'Covered for 13 weeks'}
          </div>
          <h3>
            {gap
              ? gap.name + ' runs out ' + date(gap.cover)
              : risk
                ? risk.name + ' arrives ' + date(7)
                : 'No shortage projected'}
          </h3>
          <p>
            {gap
              ? count(gap.gap) +
                ' units at risk in this forecast before delivery on ' +
                date(gap.arrival) +
                '. Order by ' +
                date(gap.first) +
                '.'
              : risk
                ? count(base.lost - plan.lost) +
                  ' units of demand protected for ' +
                  money(fee) +
                  ' in extra freight.'
                : 'Planned deliveries cover projected demand at current lead times.'}
          </p>
          <label className="sp-range">
            Demand change
            <b>
              {demand > 0 ? '+' : ''}
              {demand}%
            </b>
            <input
              type="range"
              aria-label="Demand change"
              min="-20"
              max="40"
              step="5"
              value={demand}
              onChange={(e) => {
                setDemand(Number(e.target.value))
                setRush(false)
              }}
            />
          </label>
          <button
            type="button"
            className="sp-toggle"
            role="switch"
            aria-checked={rush}
            disabled={!risk}
            onClick={() => setRush(!rush)}
            aria-label="Expedite first PO"
          >
            <span>
              Expedite first PO<small>7-day delivery · 12% extra freight</small>
            </span>
            <i />
          </button>
        </section>
        <Cash plan={plan} month={month} />
      </div>
      <section className="panel sp-schedule">
        <h2>Purchase orders</h2>
        <p>Open a product for its full 13-week schedule. All orders are proposals.</p>
        {plan.plans.map((p, i) => (
          <details key={p.name + i}>
            <summary>
              <span>
                {p.name}
                <small>{count(p.rate)} units / day</small>
              </span>
              <span>
                {p.cover} days<small>Stock cover</small>
              </span>
              <span>
                {p.orders.length ? date(p.first) : 'Later'}
                <small>Order by</small>
              </span>
              <span>
                {p.orders.length ? money(p.orders[0].cost) : '—'}
                <small>First PO</small>
              </span>
              <ChevronRight size={16} />
            </summary>
            <p>
              {count(p.onHand)} units on hand · {money(p.value)} at cost · {p.lead}-day standard
              lead time
            </p>
            {p.orders.map((o) => (
              <div className="sp-line" key={o.arrival}>
                <span>
                  {date(o.day)} · {count(o.quantity)} units{o.rush ? ' · expedited' : ''}
                  <small>Arrives {date(o.arrival)}</small>
                </span>
                <b>{money(o.cost)}</b>
              </div>
            ))}
          </details>
        ))}
      </section>
      {setup}
      <p className="sp-fine">
        {sample ? 'Simulated opening stock, cash and lead times. ' : ''}Starts {date(0)} with{' '}
        {money(opening)}. Each PO is paid upfront when cover reaches lead time plus seven days.
        Orders restore at least 35 days of cover on receipt. Expediting applies only to first orders
        facing shortages with lead times over seven days. Net receipts after fulfillment and fees
        follow unit demand weighted by cost. Ads, overhead and taxes stay at{' '}
        {monthName(month, true)}’s daily pace. No collection delays or existing open orders. Changes
        last until you leave this report.
      </p>
    </div>
  )
}

export function Retail(props: Props) {
  return (
    <RetailReport
      key={props.report.month + props.brand + props.sample + totals(props.report.rows).sales}
      {...props}
    />
  )
}

function RetailReport({ report: { rows, month }, sample, brand }: Props) {
  const [accounts, setAccounts] = useState(() => retailAccounts(rows, sample, brand))
  const [selection, select] = useState(sample ? -1 : 0)
  const [reduction, setReduction] = useState(20)
  const selected = accounts[selection]
  const data = retailMetrics(selected ? [selected] : accounts, month, reduction)
  const stats = accounts.map((a) => retailMetrics([a], month, reduction))
  const upper = Math.max(1, ...stats.map((s) => s.velocity || 0))
  if (!accounts.length)
    return (
      <div className="panel empty">
        <Store />
        <h2>No sales sources this month</h2>
        <p>Import wholesale sales to review margins and enter store activity.</p>
      </div>
    )
  return (
    <div className="supply-retail">
      <div className="sp-selector">
        <label>
          <Store size={17} />
          {sample ? 'Region' : 'Wholesale source'}
          <select
            value={selection}
            aria-label={sample ? 'Region' : 'Retailer'}
            onChange={(e) => select(Number(e.target.value))}
          >
            {sample && <option value={-1}>All regions</option>}
            {accounts.map((a, i) => (
              <option key={a.name} value={i}>
                {a.name}
              </option>
            ))}
          </select>
        </label>
        <span>
          {sample ? 'Simulated regions · Wholesale P&L' : 'Choose a wholesale sales source'}
        </span>
      </div>
      <Figures
        items={[
          ['Net wholesale sales', money(data.sales), money(data.gross) + ' invoiced'],
          [
            'Contribution margin',
            margin(data.contributionMargin),
            money(data.contribution) + ' after direct costs',
          ],
          [
            'Units / store / week',
            fmt(data.velocity),
            data.stores ? count(data.stores) + ' active stores' : 'Enter store activity below',
          ],
        ]}
      />
      {!sample && (
        <form
          className="panel sp-manual"
          key={selection}
          onSubmit={(e) => {
            e.preventDefault()
            const values = new FormData(e.currentTarget)
            setAccounts(
              accounts.map((a, i) =>
                i === selection
                  ? {
                      ...a,
                      stores: Number(values.get('stores')),
                      units: Number(values.get('units')),
                    }
                  : a,
              ),
            )
          }}
        >
          <label>
            Active stores
            <input name="stores" type="number" required min="1" defaultValue={selected.stores} />
          </label>
          <label>
            Units sold in stores
            <input name="units" type="number" required min="0" defaultValue={selected.units} />
          </label>
          <button className="btn dark">Update velocity</button>
        </form>
      )}
      <div className="sp-grid">
        <section className="panel sp-velocity">
          <h2>Sales velocity</h2>
          <p>
            Units sold per active store per week.{' '}
            {sample
              ? 'Select a region to check its margin.'
              : 'Select a retailer to check its margin.'}
          </p>
          {accounts.map((a, i) => (
            <button
              key={a.name}
              type="button"
              aria-pressed={selection === i}
              onClick={() => select(selection === i && sample ? -1 : i)}
            >
              <span>
                {a.name}
                <small>{a.stores ? count(a.stores) + ' stores' : 'No store data'}</small>
              </span>
              <span>
                <i style={{ width: ((stats[i].velocity || 0) * 100) / upper + '%' }} />
              </span>
              <b>{fmt(stats[i].velocity)}</b>
            </button>
          ))}
        </section>
        <section className="panel sp-deductions">
          <h2>Retailer deductions</h2>
          <strong>{money(data.deductions)}</strong>
          <p>
            {data.gross
              ? margin((data.deductions / data.gross) * 100) + ' of gross invoices'
              : 'No gross invoices'}{' '}
            · {selected?.name || 'All regions'}
          </p>
          <div className="sp-stack">
            {[data.discounts, data.refunds, data.fees].map((n, i) => (
              <i
                key={i}
                style={{ width: data.deductions ? (n * 100) / data.deductions + '%' : 0 }}
              />
            ))}
          </div>
          {(
            [
              ['Trade discounts', data.discounts],
              ['Returns', data.refunds],
              ['Retailer fees', data.fees],
            ] as const
          ).map(([k, v]) => (
            <div className="sp-line" key={k}>
              <span>{k}</span>
              <b>{money(v, 2)}</b>
            </div>
          ))}
        </section>
      </div>
      <section className="panel sp-trade">
        <div>
          <h2>Trade spend scenario</h2>
          <p>Hold volume and other costs flat. Reduce discounts by a share of current spend.</p>
        </div>
        <label className="sp-range">
          Discount reduction<b>{reduction}%</b>
          <input
            aria-label="Trade discount reduction"
            type="range"
            min="0"
            max="100"
            step="5"
            value={reduction}
            onChange={(e) => setReduction(+e.target.value)}
          />
        </label>
        <div className="sp-result">
          <strong>{money(data.projected)}</strong>
          <small>Projected contribution · +{money(data.gain)}</small>
        </div>
      </section>
      <p className="sp-fine">
        {sample
          ? 'Store counts, point-of-sale units and regional allocations are simulated. Their financial totals reconcile to Wholesale.'
          : 'Use separate source names for each retailer and enter point-of-sale units. Unreported costs count as zero. Store inputs last until you leave this report.'}{' '}
        Net sales already exclude discounts and returns. Fees, product cost, fulfillment and direct
        advertising are deducted once in contribution. Velocity assumes all stores traded throughout{' '}
        {monthName(month)}.
      </p>
    </div>
  )
}
