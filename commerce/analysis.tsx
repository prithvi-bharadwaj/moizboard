import { useState } from 'react'
import { ChevronRight, ReceiptText, UsersRound } from 'lucide-react'
import { money, monthName, totals, groups, offset } from './data'
import { matureCohorts, type WindowDays } from './cohorts'
import { Logo } from './charts'
import type { Report } from './reports'

const sign = (n: number, digits = 0) => (n > 0 ? '+' : '') + money(n, digits)
const points = (n: number) => (n > 0 ? '+' : '') + Number(n.toFixed(1)) + ' pts'
const rate = (n: number) => Number(n.toFixed(1)) + '%'
const unit = (r: ReturnType<typeof totals>) => (r.orders ? r.contribution / r.orders : 0)
export function Brief({ report, go }: { report: Report; go: (page: string) => void }) {
  const a = totals(report.rows),
    b = totals(report.before)
  if (!a.orders || !b.orders) return null
  const delta = a.profit - b.profit,
    diff = unit(a) - unit(b)
  return (
    <button className="brief panel" onClick={() => go('Monthly P&L')}>
      <span className="brief-icon">
        <ReceiptText size={20} />
      </span>
      <span>
        <b>
          Profit {delta >= 0 ? 'rose' : 'fell'} {money(Math.abs(delta))}.
        </b>{' '}
        Contribution per order {diff >= 0 ? 'rose' : 'fell'} {money(Math.abs(diff), 2)} to{' '}
        {money(unit(a), 2)}.
      </span>
      <span className="bridge-link">See breakdown</span>
      <ChevronRight size={18} />
    </button>
  )
}

export function ProfitBridge({ report }: { report: Report }) {
  const [open, setOpen] = useState(false)
  const a = totals(report.rows),
    b = totals(report.before)
  if (!a.orders || !b.orders) return null
  const volume = Math.round((a.orders - b.orders) * unit(b) * 100) / 100
  const perOrder = a.contribution - b.contribution - volume
  const drivers: [string, number][] = [
    ['Order volume', volume],
    ['Contribution per order', perOrder],
    ['Operating expenses', b.overhead - a.overhead],
    ['Interest & taxes', b.tax - a.tax],
  ]
  const scale = Math.max(1, ...drivers.map(([, n]) => Math.abs(n)))
  return (
    <section className="panel bridge">
      <button className="heading" aria-expanded={open} onClick={() => setOpen(!open)}>
        <span>
          <b>{sign(a.profit - b.profit)}</b> change in net profit
        </span>
        <span className="bridge-link">{open ? 'Hide' : 'Show'} math</span>
        <ChevronRight size={17} />
      </button>
      <div className="driver-grid">
        {drivers.map(([name, n]) => (
          <div key={name}>
            <span>{name}</span>
            <b className={n >= 0 ? 'gain' : 'loss'}>{sign(n)}</b>
            <div className="driver-track">
              <i
                style={{
                  width: (Math.abs(n) * 100) / scale + '%',
                  background: n >= 0 ? '#22a882' : '#ed7342',
                }}
              />
            </div>
          </div>
        ))}
      </div>
      {open && (
        <div className="math">
          <p>
            At {monthName(offset(report.month, -1), true)}’s contribution of {money(unit(b), 2)} per
            order, the change of {(a.orders - b.orders).toLocaleString('en-US')} orders accounts for{' '}
            {sign(volume, 2)}.
          </p>
          <p>
            Contribution per order moved from {money(unit(b), 2)} to {money(unit(a), 2)}. Across{' '}
            {a.orders.toLocaleString('en-US')} orders, that adds {sign(perOrder, 2)}. The calculation
            uses unrounded amounts.
          </p>
          <p>
            Starting profit of {money(b.profit)} plus all four changes gives {money(a.profit)}.
            Contribution deducts product costs, fulfillment, fees and ads from net sales.
          </p>
        </div>
      )}
    </section>
  )
}
export function Retention({
  month,
  days,
  auto,
  select,
  index,
  setIndex,
}: {
  month: string
  days: WindowDays
  auto: boolean
  index: number
  setIndex: (i: number) => void
  select: (d: WindowDays, automatic: boolean) => void
}) {
  const cohorts = matureCohorts(month, days)

  const current = cohorts[index],
    prior = cohorts[index + 1]
  const repeat = (c: { manual: number; auto: number; buyers: number }, include = auto) =>
    (100 * (c.manual + (include ? c.auto : 0))) / c.buyers
  const date = (m: string) => monthName(m, true) + ' ' + m.slice(0, 4)
  const delta = repeat(current) - repeat(prior)
  const manualDelta = repeat(current, false) - repeat(prior, false)
  return (
    <>
      <section className="panel retention">
        <div className="heading">
          <h2>Repeat purchase rate</h2>
          <div className="segments">
            {([30, 60, 90] as const).map((d) => (
              <button
                key={d}
                aria-pressed={d === days}
                onClick={() => {
                  setIndex(0)
                  select(d, auto)
                }}
              >
                {d}d
              </button>
            ))}
          </div>
        </div>
        <div className="ret-controls">
          <div>
            <span className="big-rate">{rate(repeat(current))}</span>
            <span className={delta >= 0 ? 'gain' : 'loss'}>
              {points(delta)} vs {monthName(prior.month, true)}
            </span>
            <p>
              {(current.manual + (auto ? current.auto : 0)).toLocaleString('en-US')} of{' '}
              {current.buyers.toLocaleString('en-US')} first-time buyers in {date(current.month)}
            </p>
          </div>
          <button
            className="renewals"
            role="switch"
            aria-checked={auto}
            onClick={() => select(days, !auto)}
          >
            Include automatic renewals
            <i />
          </button>
        </div>
        <div className="cohort-key">
          <span>Manual reorder</span>
          <span>Automatic only</span>
        </div>
        <div className="cohorts">
          {cohorts.slice(0, -1).map((c, i) => (
            <button key={c.month} aria-pressed={i === index} onClick={() => setIndex(i)}>
              <span>{date(c.month)}</span>
              <span className="bars">
                <i style={{ width: repeat(c, false) + '%' }} />
                {auto && <i style={{ width: repeat(c, true) - repeat(c, false) + '%' }} />}
              </span>
              <b>{rate(repeat(c))}</b>
            </button>
          ))}
        </div>
        <p className="note">
          Select a Shopify cohort to inspect its first products. Only buyers with a full {days}-day
          window are included. A buyer who reordered manually and renewed counts once as manual.
        </p>
      </section>
      <section className="panel products">
        <div className="heading">
          <h2>First product</h2>
          <span>{date(current.month)}</span>
        </div>
        <p>
          Manual repeat {manualDelta === 0 ? 'held steady' : manualDelta > 0 ? 'rose' : 'fell'} from{' '}
          {rate(repeat(prior, false))} to {rate(repeat(current, false))}. Automatic-only renewals
          account for {rate(repeat(current, true) - repeat(current, false))} of the cohort.
        </p>
        {current.items.map((item, i) => {
          const diff = repeat(item) - repeat(prior.items[i])
          return (
            <div key={item.product} className="product-row">
              <div>
                <b>{item.product}</b>
                <small>{item.buyers.toLocaleString('en-US')} buyers</small>
              </div>
              <span>{rate(repeat(item))}</span>
              <b className={diff < 0 ? 'loss' : diff > 0 ? 'gain' : ''}>{points(diff)}</b>
            </div>
          )
        })}
        <p className="note">
          Change compares each product with {monthName(prior.month, true)}. Each buyer is assigned one
          first product. These cohorts are simulated separately from the order totals.
        </p>
      </section>
    </>
  )
}
export function RetentionTeaser({ month, go }: { month: string; go: () => void }) {
  const [latest, previous] = matureCohorts(month, 90)
  const all = ((latest.manual + latest.auto) / latest.buyers) * 100
  return (
    <section className="panel teaser">
      <div className="heading">
        <h2>
          <UsersRound size={19} />
          Repeat purchase
        </h2>
        <small>90 days</small>
      </div>
      <div className="pair">
        <div>
          <b>{rate(all)}</b>All repeats
        </div>
        <div>
          <b>{rate((latest.manual / latest.buyers) * 100)}</b>Manual only
        </div>
      </div>
      <p>
        {monthName(latest.month, true)} buyers who reordered manually made up{' '}
        {rate((latest.manual / latest.buyers) * 100)} of the cohort, vs{' '}
        {rate((previous.manual / previous.buyers) * 100)} in {monthName(previous.month, true)}.
      </p>
      <button className="text-link" onClick={go}>
        Inspect cohorts <ChevronRight size={16} />
      </button>
    </section>
  )
}
export function AdScenario({
  report,
  change,
  setChange,
}: {
  report: Report
  change: number
  setChange: (n: number) => void
}) {
  const a = totals(report.rows),
    meta = groups(report.rows).find((s) => s.source === 'Meta Ads')?.ads
  if (!meta || !a.ads) return null
  return (
    <section className="panel scenario">
      <h2>
        <Logo name="Meta Ads" />
        Meta exposure
      </h2>
      <p>
        Meta accounts for {rate((meta / a.ads) * 100)} of ad spend. If sales and other costs stay flat,
        how much profit is at risk?
      </p>
      <label>
        <span>
          Change in Meta spend{' '}
          <b>
            {change > 0 ? '+' : ''}
            {change}%
          </b>
        </span>
        <input
          aria-label="Change in Meta spend"
          type="range"
          min="-30"
          max="50"
          step="5"
          value={change}
          onChange={(e) => setChange(+e.target.value)}
        />
      </label>
      <div className="pair">
        <div>
          <b>{money(a.profit - (meta * change) / 100)}</b>Modeled net profit
        </div>
        <div>
          <b>{sign((-meta * change) / 100)}</b>Impact on profit
        </div>
      </div>
    </section>
  )
}
