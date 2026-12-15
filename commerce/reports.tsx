import { useState } from 'react'
import { ArrowRight, ChevronRight, ChevronLeft, ArrowUpRight } from 'lucide-react'
import {
  totals,
  groups,
  format,
  money,
  pct,
  monthName,
  offset,
  costs,
  labels,
  statement,
  type Row,
  type Metric,
  type Field,
} from './data'
import { Change, Logo } from './charts'

export type Report = { rows: Row[]; before: Row[]; month: string }
export function PL({ rows, before, month, open }: { open?: () => void } & Report) {
  const [detail, setDetail] = useState<Metric | null>(null)
  const data = totals(rows),
    prev = totals(before)
  const keys: Metric[] = open ? ['sales', 'grossProfit', 'ads', 'contribution', 'profit'] : statement
  const aggregates = ['sales', 'grossProfit', 'contribution', 'profit']
  const moneyCell = (key: Metric, value: number) =>
    key === 'margin' ? format(key, value) : money(value, open ? 0 : 2)
  return (
    <section className="panel pl">
      <div className="heading">
        <h2>{open ? 'Profit & loss' : 'Monthly statement'}</h2>
        {open ? (
          <button className="text-link" onClick={open}>
            Full report <ArrowRight size={15} />
          </button>
        ) : (
          <span className="muted">USD</span>
        )}
      </div>
      <div className="scroll">
        <table className={open ? '' : 'report-table'}>
          <thead>
            <tr>
              <th>Line item</th>
              <th>
                {monthName(month, true)} {month.slice(0, 4)}
              </th>
              <th>
                {monthName(offset(month, -1), true)} {offset(month, -1).slice(0, 4)}
              </th>
              <th>Change</th>
            </tr>
          </thead>
          {keys.map((k) => {
            const cost = costs.includes(k as Field) || ['discounts', 'refunds'].includes(k)
            const sources = groups(rows).filter((s) => s[k])
            return (
              <tbody key={k}>
                <tr
                  className={
                    k === 'profit' ? 'highlight' : !open && aggregates.includes(k) ? 'subtotal' : ''
                  }
                >
                  <td>
                    {!open && !aggregates.includes(k) && k !== 'margin' && sources.length ? (
                      <button
                        className="disclose"
                        aria-expanded={detail === k}
                        onClick={() => setDetail(detail === k ? null : k)}
                      >
                        <ChevronRight size={15} />
                        {labels[k]}
                      </button>
                    ) : (
                      labels[k]
                    )}
                  </td>
                  <td>
                    {moneyCell(k, data[k])}
                    {!open && !!before.length && (
                      <small className="prev-inline">
                        {monthName(offset(month, -1), true)} {moneyCell(k, prev[k])}
                      </small>
                    )}
                  </td>
                  <td>{before.length ? moneyCell(k, prev[k]) : '—'}</td>
                  <td>
                    <Change value={pct(data[k], prev[k])} invert={cost} />
                  </td>
                </tr>
                {!open &&
                  detail === k &&
                  sources.map((s) => (
                    <tr className="child" key={s.source}>
                      <td>{s.source}</td>
                      <td>{moneyCell(k, s[k])}</td>
                      <td colSpan={2} />
                    </tr>
                  ))}
              </tbody>
            )
          })}
        </table>
      </div>
    </section>
  )
}
export function findings({ rows, month, before }: Report) {
  const data = totals(rows),
    prev = totals(before),
    last = monthName(offset(month, -1), true)
  const salesDelta = data.sales - prev.sales
  const top = groups(rows).sort((a, b) => b.sales - a.sales)[0]
  const past = groups(before)
  const driver = groups(rows)
    .map((s) => ({ ...s, gain: s.sales - (past.find((c) => c.source === s.source)?.sales || 0) }))
    .sort((a, b) => b.gain - a.gain)[0]
  const list: string[] = []
  if (!rows.length) return ['Add a data source to begin.']
  if (prev.sales && data.sales && driver?.gain > 0)
    list.push(
      driver.source + ' led growth, adding ' + money(driver.gain) + ' in net sales vs ' + last + '.',
    )
  else if (top?.sales > 0 && data.sales > 0)
    list.push(
      top.source + ' accounted for ' + ((top.sales / data.sales) * 100).toFixed(1) + '% of net sales.',
    )
  if (prev.sales && data.sales)
    list.push(
      'Net margin ' +
        (data.margin >= prev.margin ? 'rose' : 'fell') +
        ' ' +
        Math.abs(data.margin - prev.margin).toFixed(1) +
        ' points to ' +
        data.margin.toFixed(1) +
        '%.',
    )
  if (data.ads && data.sales)
    list.push(
      'Every $1 in ad spend corresponded to ' +
        money(data.sales / data.ads, 2) +
        ' in net sales across all channels.',
    )
  if (prev.sales)
    list.push(
      'Net sales ' +
        (salesDelta >= 0 ? 'grew' : 'fell') +
        ' by ' +
        money(Math.abs(salesDelta)) +
        ' vs ' +
        last +
        '.',
    )
  return list
}
export function Insights({ report, ask }: { report: Report; ask: () => void }) {
  return (
    <section className="panel insights">
      <svg className="waves" viewBox="0 0 240 120" aria-hidden>
        {Array.from({ length: 24 }, (_, i) => (
          <path
            key={i}
            d={
              'M' +
              (50 + i * 7) +
              ' -10 C 90 ' +
              (45 + i * 1.8) +
              ' 180 ' +
              (-30 + i * 4) +
              ' 260 ' +
              (35 + i * 3)
            }
            stroke="#f6a077"
            strokeWidth=".75"
            fill="none"
          />
        ))}
      </svg>
      <h2>
        <Logo name="Claude" />
        Insights
      </h2>
      {findings(report)
        .slice(0, 3)
        .map((t) => (
          <p key={t}>{t}</p>
        ))}
      <button className="text-link" onClick={ask}>
        Explore with Claude <ArrowRight size={15} />
      </button>
    </section>
  )
}
export function Breakdown({
  report,
  page,
  filter,
  clear,
  choose,
}: {
  choose: (s: string) => void
  report: Report
  page: string
  filter: string
  clear: () => void
}) {
  const { rows, before, month } = report
  const sales = page === 'Sales channels',
    ads = page === 'Marketing'
  const items = groups(rows),
    old = groups(before)
  const keys: Field[] = ads ? ['ads'] : sales ? ['gross', 'discounts', 'refunds', 'orders'] : costs
  const selected = items
    .filter((row) => keys.some((k) => row[k]))
    .sort((a, b) =>
      sales ? b.sales - a.sales : ads ? b.ads - a.ads : b.sales - b.profit - (a.sales - a.profit),
    )
  const data = totals(rows)
  const stats: Metric[] = sales
    ? ['sales', 'orders', 'aov']
    : ads
      ? ['ads', 'sales']
      : ['cogs', 'overhead', 'ads']
  const adRatio = data.ads ? data.sales / data.ads : 0
  const active = filter
  const filtered = rows.filter((r) => r.source === active)
  const prev = before.filter((r) => r.source === active)
  return (
    <>
      {active ? (
        <>
          <button
            className="back"
            onClick={() => {
              clear()
            }}
          >
            <ChevronLeft size={16} />
            All sources
          </button>
          <h2>
            <Logo name={active} />
            {active}
          </h2>
          <PL month={month} rows={filtered} before={prev} />
          <p className="note">
            Only amounts assigned to {active} are included. Shared costs are excluded.
          </p>
        </>
      ) : (
        <>
          <div className="stats">
            {stats.map((k) => (
              <div className="panel" key={k}>
                {labels[k]}
                <strong>{format(k, data[k])}</strong>
              </div>
            ))}
            {ads && (
              <div className="panel">
                Blended MER<strong>{data.ads ? adRatio.toFixed(2) + '×' : '—'}</strong>
              </div>
            )}
          </div>
          <section className="panel pl">
            <div className="heading">
              <h2>{sales ? 'Sales performance' : ads ? 'Spend by platform' : 'Costs by category'}</h2>
              <span className="muted">{monthName(month)}</span>
            </div>
            <div className="scroll">
              <table className="breakdown">
                <thead>
                  <tr>
                    {(sales
                      ? ['Channel', 'Net sales', 'Orders', 'Avg. order value', 'Sales change']
                      : ads
                        ? ['Platform', 'Ad spend', 'Share', 'Spend change']
                        : ['Category', 'Amount', '% of sales', 'Change']
                    ).map((k) => (
                      <th key={k}>{k}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {sales || ads
                    ? selected.map((s) => {
                        const last = old.find((o) => o.source === s.source)
                        const k = sales ? 'sales' : 'ads'
                        return (
                          <tr key={s.source}>
                            <td>
                              <button className="source-link" onClick={() => choose(s.source)}>
                                <Logo name={s.source} />
                                {s.source}
                                <ArrowUpRight size={14} />
                              </button>
                            </td>
                            <td>{money(s[k], 2)}</td>
                            {sales ? (
                              <>
                                <td>{format('orders', s.orders)}</td>
                                <td>{format('aov', s.aov)}</td>
                              </>
                            ) : (
                              <td>{data.ads ? ((s.ads / data.ads) * 100).toFixed(1) + '%' : '—'}</td>
                            )}
                            <td>
                              <Change invert={ads} value={pct(s[k], last?.[k] || 0)} />
                            </td>
                          </tr>
                        )
                      })
                    : costs.map((k) => (
                        <tr key={k}>
                          <td>{labels[k]}</td>
                          <td>{money(data[k], 2)}</td>
                          <td>{data.sales ? ((data[k] / data.sales) * 100).toFixed(1) + '%' : '—'}</td>
                          <td>
                            <Change invert value={pct(data[k], totals(before)[k])} />
                          </td>
                        </tr>
                      ))}
                </tbody>
              </table>
            </div>
            {!selected.length && <p className="empty">No matching records this month.</p>}
          </section>
          {ads && (
            <p className="note">
              Marketing efficiency ratio (MER) divides all net sales by total ad spend. It includes
              organic sales.
            </p>
          )}
        </>
      )}
    </>
  )
}
