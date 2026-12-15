import { useMemo, useState } from 'react'
import {
  CalendarDays,
  Check,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Copy,
  Flag,
  TriangleAlert,
} from 'lucide-react'
import { costs, format, labels, money, monthName, offset, pct, totals, type Metric } from './data'
import type { Report } from './reports'
import { Change, Logo } from './charts'
import { brands, dailyFor, portfolioFor, type Comparison, type ImportedStore } from './founderData'
import './founder.css'

type FounderProps = {
  report: Report
  sample: boolean
  go: (page: string) => void
  brand: string
  setBrand: (id: string) => void
  imported?: ImportedStore[]
}
const count = (n: number) => Math.round(n).toLocaleString('en-US')
const signed = (n: number) => (n > 0 ? '+' : '') + money(n)
const rate = (n: number) => n.toFixed(1) + '%'
const points = (n: number) => (n > 0 ? '+' : '') + n.toFixed(1) + ' pts'
const tone = (n: number) => (n === 0 ? '' : n > 0 ? 'founder-gain' : 'founder-loss')
const dateLabel = (date: string) =>
  new Date(date + 'T12:00').toLocaleDateString('en-US', {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
  })
const baselineOptions = { weekday: 'Same weekday', week: 'Prior 7 days', previous: 'Previous day' }

function CopyBrief({ summary }: { summary: string }) {
  const [status, setStatus] = useState<'ready' | 'copied' | 'manual'>('ready')
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(summary)
      setStatus('copied')
      setTimeout(() => setStatus('ready'), 1800)
    } catch {
      setStatus('manual')
    }
  }
  return (
    <>
      <button className="btn" onClick={copy}>
        {status === 'copied' ? <Check /> : <Copy />}
        {status === 'copied' ? 'Copied' : 'Copy brief'}
      </button>
      {status === 'manual' && (
        <textarea
          className="founder-text"
          aria-label="Daily summary"
          readOnly
          value={summary}
          onFocus={(e) => e.currentTarget.select()}
        />
      )}
    </>
  )
}

export function Briefing({ report, sample, go, brand, imported }: FounderProps) {
  const { month, rows, before } = report
  const dates = useMemo(() => Array.from(new Set(rows.map((r) => r.date))).sort(), [rows])
  const [picked, setPicked] = useState('')
  const [comparison, setComparison] = useState<Comparison>('weekday')
  const date = dates.includes(picked) ? picked : dates.at(-1)
  if (!date) return <p className="panel founder-empty">No daily entries for this month.</p>
  const position = dates.indexOf(date)
  const {
    now,
    prior,
    channels,
    dates: baseline,
    expected,
    refunds,
    priorRefunds,
  } = dailyFor(rows, before, date, comparison)
  const compared = baseline.length > 0
  const missing = costs.filter((k) => !rows.some((r) => r.date === date && r[k] !== undefined))
  const name = sample
    ? brands.find((b) => b.id === brand)?.name || 'Demo'
    : imported?.find((b) => b.id === brand)?.name || 'Imported data'
  const days = dates.map((day) => ({
    day,
    profit: totals(rows.filter((r) => r.date === day)).profit,
  }))
  const maximum = Math.max(0, ...days.map((d) => d.profit)),
    minimum = Math.min(0, ...days.map((d) => d.profit))
  const scale = maximum - minimum || 1
  const top = channels[0]
  const signals: { title: string; text: string; page: string; alert: boolean }[] = []
  if (!sample && missing.length)
    signals.push({
      title: 'Check profit coverage',
      text:
        'No ' +
        missing.map((k) => labels[k].toLowerCase()).join(', ') +
        ' entries for this day. Reconcile monthly totals before acting.',
      page: 'Monthly close',
      alert: true,
    })
  if (compared && now.gross > 0 && prior.gross > 0 && refunds - priorRefunds >= 0.5) {
    signals.push({
      title: 'Refund rate up ' + (refunds - priorRefunds).toFixed(1) + ' pts',
      text:
        money(now.refunds) +
        ' in refunds, ' +
        rate(refunds) +
        ' of gross sales vs ' +
        rate(priorRefunds) +
        '. Check the returns by channel.',
      page: 'Sales channels',
      alert: true,
    })
  }
  if (compared && prior.sales > 0 && now.sales > 0) {
    const shift = 100 * (now.ads / now.sales - prior.ads / prior.sales)
    if (Math.abs(shift) >= 1 && now.ads && prior.ads)
      signals.push({
        title: 'Ad spend took ' + rate((100 * now.ads) / now.sales) + ' of sales',
        text:
          points(shift) +
          ' vs the baseline. ' +
          (shift > 0
            ? 'Check which campaigns raised spend before increasing budgets.'
            : 'Check whether lower spend per sales dollar holds next week.'),
        page: 'Marketing',
        alert: shift > 0,
      })
    const margin = now.margin - prior.margin
    if (margin <= -2)
      signals.push({
        title: 'Net margin down ' + (-margin).toFixed(1) + ' pts',
        text: 'Review cost changes against sales in the full monthly statement.',
        page: 'Monthly P&L',
        alert: true,
      })
  }
  if (compared && top)
    signals.push({
      title: top.source + ' led the sales change',
      text:
        signed(top.delta) +
        ' vs the daily baseline. Compare the channel mix before adjusting fulfillment capacity.',
      page: 'Sales channels',
      alert: top.delta < 0,
    })
  if (compared && prior.orders && now.orders >= prior.orders * 1.25 && sample && brand === 'native')
    signals.push({
      title: 'Order volume rose ' + rate(pct(now.orders, prior.orders)!),
      text:
        count(now.orders) +
        ' orders vs ' +
        count(prior.orders) +
        ' normally. Check stock cover before the next promotion.',
      page: 'Inventory',
      alert: true,
    })
  if (!signals.length)
    signals.push({
      title: compared ? 'Review the month to date' : 'No matching history',
      text: compared
        ? 'Check expenses against the monthly statement.'
        : 'Choose another comparison or add earlier records to calculate a baseline.',
      page: 'Monthly P&L',
      alert: false,
    })
  signals.sort((a, b) => Number(b.alert) - Number(a.alert))
  const basis = compared
    ? comparison === 'weekday'
      ? baseline.length +
        ' prior ' +
        new Date(date + 'T12:00').toLocaleDateString('en-US', { weekday: 'long' }) +
        (baseline.length === 1 ? '' : 's')
      : comparison === 'week'
        ? baseline.length + ' prior days'
        : 'previous day'
    : 'no comparison'
  const figures = ['sales', 'orders', 'ads', 'margin'] as const
  const summary = [
    name + (sample ? ' · Demo' : ' · Preliminary') + ' · ' + date,
    'Net profit ' +
      money(now.profit) +
      (compared ? ' (' + signed(now.profit - prior.profit) + ' vs ' + basis + ')' : ''),
    ...figures.map((k) => labels[k] + ' ' + format(k, now[k])),
    ...signals.map((s) => s.title + '. ' + s.text),
  ].join('\n')
  return (
    <div className="founder">
      <div className="founder-tools">
        <div className="founder-nav">
          <button
            aria-label="Previous report date"
            disabled={!position}
            onClick={() => setPicked(dates[position - 1])}
          >
            <ChevronLeft size={17} />
          </button>
          <label>
            <CalendarDays size={16} />
            {dateLabel(date)}
            <select
              aria-label="Brief date"
              value={date}
              onChange={(e) => setPicked(e.target.value)}
            >
              {dates.map((d) => (
                <option key={d} value={d}>
                  {dateLabel(d)}
                </option>
              ))}
            </select>
          </label>
          <button
            aria-label="Next report date"
            disabled={position === dates.length - 1}
            onClick={() => setPicked(dates[position + 1])}
          >
            <ChevronRight size={17} />
          </button>
        </div>
        <label className="btn founder-choice">
          {baselineOptions[comparison]}
          <ChevronDown size={15} />
          <select
            aria-label="Daily comparison"
            value={comparison}
            onChange={(e) => setComparison(e.target.value as Comparison)}
          >
            {Object.entries(baselineOptions).map(([key, value]) => (
              <option key={key} value={key}>
                {value}
              </option>
            ))}
          </select>
        </label>
        <CopyBrief summary={summary} />
      </div>
      <div className="founder-hero">
        <div>
          <p>
            {name} · {sample ? 'Net profit' : 'Preliminary net profit'}
          </p>
          <strong>{money(now.profit)}</strong>
          <p>
            {compared ? (
              <>
                <b>{signed(now.profit - prior.profit)}</b> vs {basis}
              </>
            ) : (
              'No daily baseline'
            )}
          </p>
        </div>
        <div>
          <div className="founder-bars" role="group" aria-label="Daily net profit">
            {days.map(({ day, profit }) => (
              <button
                key={day}
                title={dateLabel(day) + ' · ' + money(profit)}
                aria-label={dateLabel(day) + ' · ' + money(profit)}
                aria-pressed={day === date}
                onClick={() => setPicked(day)}
              >
                <i
                  style={{
                    height: (Math.abs(profit) / scale) * 100 + '%',
                    bottom: ((Math.min(0, profit) - minimum) / scale) * 100 + '%',
                  }}
                  className={profit < 0 ? 'negative' : ''}
                />
              </button>
            ))}
          </div>
          <div className="founder-ticks">
            <span>{dateLabel(dates[0])}</span>
            <span>{dateLabel(dates[dates.length - 1])}</span>
          </div>
        </div>
      </div>
      <div className="panel founder-metrics">
        {figures.map((k) => (
          <div key={k}>
            <p>{labels[k]}</p>
            <strong>{format(k, now[k])}</strong>
            {compared ? (
              k === 'margin' ? (
                <span className={tone(now.margin - prior.margin)}>
                  {points(now.margin - prior.margin)}
                </span>
              ) : (
                <Change value={pct(now[k], prior[k])} invert={k === 'ads'} />
              )
            ) : (
              <small>—</small>
            )}
          </div>
        ))}
      </div>
      <div className="founder-split">
        <section className="panel founder-panel">
          <h2>What needs attention</h2>
          {signals.slice(0, 3).map((s) => (
            <button className="founder-signal" key={s.title} onClick={() => go(s.page)}>
              <span className={s.alert ? 'founder-alert' : 'founder-note'}>
                {s.alert ? <TriangleAlert size={17} /> : <Flag size={17} />}
              </span>
              <span>
                <b>{s.title}</b>
                <span>{s.text}</span>
              </span>
              <ChevronRight size={16} />
            </button>
          ))}
        </section>
        <section className="panel founder-panel">
          <h2>Net sales by channel</h2>
          {channels.map((c) => (
            <div className="founder-channel" key={c.source}>
              <Logo name={c.source} />
              <span>{c.source}</span>
              <b>{money(c.sales)}</b>
              <small className={compared ? tone(c.delta) : ''}>
                {compared ? signed(c.delta) : '—'}
              </small>
            </div>
          ))}
          {!channels.length && <p>No sales posted for this day.</p>}
          <p>
            {compared
              ? 'Daily average across ' +
                baseline.map((d) => dateLabel(d).slice(5)).join(', ') +
                '.'
              : 'No earlier records in this range.'}
            {baseline.length < expected ? ' Missing dates are excluded.' : ''}
          </p>
        </section>
      </div>
      {!sample && (
        <p className="note">
          These figures include costs on their recorded dates. Month-end expenses can distort
          individual days. Missing amounts count as zero.
        </p>
      )}
    </div>
  )
}

type Rank = 'profit' | 'margin' | 'sales' | 'contribution'
const comparisonMetrics: Rank[] = ['sales', 'profit', 'margin', 'contribution']
const markColors = ['#164c40', '#7060c7', '#b65329']
function BrandChange({ metric, now, prior }: { metric: Metric; now: number; prior: number }) {
  return metric === 'margin' ? (
    <span className={tone(now - prior)}>{points(now - prior)}</span>
  ) : (
    <Change value={pct(now, prior)} />
  )
}
export function Portfolio({ report, go, brand, setBrand, sample, imported }: FounderProps) {
  const [metric, setMetric] = useState<Rank>('profit')
  const comparison = useMemo(
    () => portfolioFor(report.month, sample ? undefined : (imported ?? [])),
    [report.month, sample, imported],
  )
  const { byBrand, now, prior, reportingCount, comparable } = comparison
  if (!byBrand.length)
    return (
      <section className="panel founder-empty">
        <h2>No imported stores</h2>
        <p>Import your first store to compare results across businesses.</p>
        <button className="btn" onClick={() => go('Integrations')}>
          Open integrations
        </button>
      </section>
    )
  const available = (period: (typeof byBrand)[number]['current']) =>
    metric === 'margin' ? period.hasMargin : metric === 'sales' ? period.hasSales : period.hasRows
  const showTotal = (key: Rank) =>
    key === 'margin'
      ? comparison.salesComplete && now.sales > 0
      : key === 'sales'
        ? comparison.hasSales
        : reportingCount > 0
  const ranked = [...byBrand].sort(
    (a, b) =>
      Number(available(b.current)) - Number(available(a.current)) || b.now[metric] - a.now[metric],
  )
  const limit = Math.max(
    1,
    ...ranked.flatMap((b) => [Math.abs(b.now[metric]), Math.abs(b.prior[metric])]),
  )
  const weakest = byBrand
    .filter((b) => b.comparable)
    .sort((a, b) => a.now.margin - a.prior.margin - (b.now.margin - b.prior.margin))[0]
  const open = (id: string, page = 'Overview') => {
    setBrand(id)
    go(page)
  }
  const salesChange = weakest ? (pct(weakest.now.sales, weakest.prior.sales) ?? 0) : 0
  const month = monthName(report.month, true),
    priorMonth = monthName(offset(report.month, -1), true)
  return (
    <div className="founder">
      <div className="founder-tools">
        <h2>
          {sample
            ? 'Both brands · Fictional data'
            : reportingCount + ' of ' + byBrand.length + ' stores reporting'}
        </h2>
        <span className="founder-context">{monthName(report.month)} · USD</span>
      </div>
      {!sample && (
        <p className="note">
          Preliminary totals include recorded entries for {monthName(report.month)}. Missing costs
          count as zero.{' '}
          {comparable
            ? ''
            : 'Overall changes require matching stores with positive sales in both months.'}
        </p>
      )}
      <div className="panel founder-metrics founder-tabs">
        {comparisonMetrics.map((k) => (
          <button key={k} aria-pressed={metric === k} onClick={() => setMetric(k)}>
            <p>{labels[k]}</p>
            <strong>{showTotal(k) ? format(k, now[k]) : '—'}</strong>
            {comparable ? (
              <BrandChange metric={k} now={now[k]} prior={prior[k]} />
            ) : (
              <small>No comparison</small>
            )}
          </button>
        ))}
      </div>
      <section className="panel founder-panel">
        <div className="heading">
          <h2>{labels[metric]} by brand</h2>
          <span className="founder-legend">
            <span>{month}</span>
            <span>{priorMonth}</span>
          </span>
        </div>
        {ranked.map((b) => {
          const color = markColors[byBrand.indexOf(b) % markColors.length]
          const showNow = available(b.current),
            showPrior = available(b.last)
          return (
            <button
              className="founder-rank"
              key={b.id}
              onClick={() => open(b.id)}
              aria-label={'Open ' + b.name + ' overview'}
            >
              <span className="founder-brand">
                <i style={{ background: color }}>{b.name[0]}</i>
                <b style={{ overflowWrap: 'anywhere' }}>{b.name}</b>
                {brand === b.id && <small>Selected</small>}
              </span>
              <span className="founder-tracks">
                <i
                  style={{
                    background: color,
                    width: showNow ? (Math.abs(b.now[metric]) / limit) * 100 + '%' : '0',
                  }}
                />
                <i
                  style={{
                    width: showPrior ? (Math.abs(b.prior[metric]) / limit) * 100 + '%' : '0',
                  }}
                />
              </span>
              <span className="founder-numbers">
                <b>{showNow ? format(metric, b.now[metric]) : '—'}</b>
                <small>{showPrior ? format(metric, b.prior[metric]) : '—'}</small>
              </span>
              <span className="founder-shift">
                {b.comparable ? (
                  <BrandChange metric={metric} now={b.now[metric]} prior={b.prior[metric]} />
                ) : (
                  <small>
                    {!b.current.hasRows
                      ? 'No ' + month
                      : !b.last.hasRows
                        ? 'No ' + priorMonth
                        : 'Check sales'}
                  </small>
                )}
              </span>
              <ChevronRight size={17} />
            </button>
          )
        })}
      </section>
      {weakest && (
        <button className="brief panel" onClick={() => open(weakest.id, 'Monthly P&L')}>
          <TriangleAlert size={18} />
          <span>
            <b>
              {weakest.name} · {points(weakest.now.margin - weakest.prior.margin)} margin.
            </b>{' '}
            Sales {salesChange >= 0 ? 'rose' : 'fell'} {rate(Math.abs(salesChange))} and profit{' '}
            {weakest.now.profit >= weakest.prior.profit ? 'rose' : 'fell'}{' '}
            {money(Math.abs(weakest.now.profit - weakest.prior.profit))}.
          </span>
          <span className="bridge-link">Inspect P&amp;L</span>
          <ChevronRight size={18} />
        </button>
      )}
      <p className="note">
        Select a metric to rank brands, then open a row to explore its results.{' '}
        {sample
          ? 'Native and Caskers are examples. All figures are fictional.'
          : 'A dash means no records or insufficient sales data for that metric.'}{' '}
        Net margin divides total net profit by total net sales.
      </p>
    </div>
  )
}
