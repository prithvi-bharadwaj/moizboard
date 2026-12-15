import { useId, useState } from 'react'
import { ArrowDownRight, ArrowUpRight, ChevronDown, ArrowUpRight as Open, Store } from 'lucide-react'
import {
  format,
  days,
  totals,
  dateKey,
  labels,
  pct,
  monthName,
  palette,
  logos,
  groups,
  money,
  offset,
  type Metric,
  type Row,
} from './data'

export const metrics: Metric[] = ['sales', 'profit', 'orders', 'aov']
const colors = ['#fa682d', '#179c77', '#7564e4', '#3983ec']
export function Logo({ name }: { name: string }) {
  const file = Object.hasOwn(logos, name) && logos[name]
  return file ? <img className="logo" src={'./brands/' + file + '.svg'} alt="" /> : <Store size={18} />
}
export function Change({ value, invert = false }: { value: number | null; invert?: boolean }) {
  if (value === null) return <span className="muted">—</span>
  const Arrow = value < 0 ? ArrowDownRight : ArrowUpRight
  return (
    <span className={'change ' + (value === 0 ? 'neutral' : value > 0 !== invert ? 'up' : 'down')}>
      {!!value && <Arrow size={14} strokeWidth={2.25} />}
      {Math.abs(value).toFixed(1)}%
    </span>
  )
}
function points(values: number[], min: number, max: number, width: number, height: number) {
  return values.map((v, i) => [
    (width * i) / Math.max(1, values.length - 1),
    height * (1 - (v - min) / (max - min || 1)),
  ])
}
function path(coords: number[][]) {
  return coords
    .map(([x, y], i) => {
      if (!i) return 'M' + x + ' ' + y
      const [px, py] = coords[i - 1],
        prev = coords[i - 2] || coords[i - 1],
        next = coords[i + 1] || coords[i]
      const dx = (x - px) * 0.34
      const slope = (a: number, b: number) =>
        a * b > 0 ? Math.sign(a) * Math.min(Math.abs(a), Math.abs(b)) * 0.5 : 0
      return (
        'C' +
        (px + dx) +
        ' ' +
        (py + slope(py - prev[1], y - py)) +
        ' ' +
        (x - dx) +
        ' ' +
        (y - slope(y - py, next[1] - y)) +
        ' ' +
        x +
        ' ' +
        y
      )
    })
    .join(' ')
}
function Fill({ id, color }: { id: string; color: string }) {
  return (
    <defs>
      <linearGradient id={id} x1="0" y1="0" x2="0" y2="1">
        <stop stopColor={color} stopOpacity=".23" />
        <stop offset="1" stopColor={color} stopOpacity=".015" />
      </linearGradient>
    </defs>
  )
}
function Spark({ values, color }: { values: number[]; color: string }) {
  const id = useId(),
    line = path(points(values, Math.min(...values), Math.max(...values), 108, 33))
  return (
    <svg className="spark" viewBox="0 -3 108 44" preserveAspectRatio="none" aria-hidden>
      <Fill id={id} color={color} />
      <path d={line + ' L108 41H0Z'} fill={'url(#' + id + ')'} />
      <path d={line} stroke={color} vectorEffect="non-scaling-stroke" fill="none" strokeWidth="1.7" />
    </svg>
  )
}
type Props = {
  rows: Row[]
  before: Row[]
  month: string
  metric: Metric
  setMetric: (k: Metric) => void
}
function series(rows: Row[], month: string, k: Metric, weekly = false) {
  const step = weekly ? 7 : 1
  return Array.from(
    { length: Math.ceil(days(month) / step) },
    (_, i) =>
      totals(
        rows.filter(
          (r) => r.date >= dateKey(month, i * step) && r.date < dateKey(month, (i + 1) * step),
        ),
      )[k],
  )
}
export function KPIs({ rows, before, month, setMetric }: Props) {
  const data = totals(rows),
    last = totals(before)
  return (
    <section className="kpis">
      {metrics.map((k, i) => (
        <button
          className="panel kpi"
          key={k}
          onClick={() => setMetric(k)}
          title={'Chart ' + labels[k].toLowerCase()}
        >
          <span className="k-label">{labels[k]}</span>
          <strong>{format(k, data[k])}</strong>
          <div className="delta">
            <Change value={pct(data[k], last[k])} />
            <span>vs {monthName(offset(month, -1), true)}</span>
          </div>
          <Spark values={series(rows, month, k)} color={colors[i]} />
        </button>
      ))}
    </section>
  )
}
export function Trend({
  rows,
  before,
  metric,
  month,
  setMetric,
  weekly,
  setWeekly,
  compare,
  setCompare,
}: Props & {
  weekly: boolean
  setWeekly: (v: boolean) => void
  compare: boolean
  setCompare: (v: boolean) => void
}) {
  const [hover, setHover] = useState<number | null>(null)

  const id = useId(),
    prev = offset(month, -1)
  const current = series(rows, month, metric, weekly),
    old = series(before, prev, metric, weekly).slice(0, current.length)
  const showOld = compare && !!before.length
  const values = showOld ? [...current, ...old] : current
  const min = Math.min(0, ...values),
    max = Math.max(1, ...values)
  const rough = (max - min) / 4,
    base = 10 ** Math.floor(Math.log10(rough))
  const step = [1, 1.25, 1.5, 2, 2.5, 3, 4, 5, 6, 8, 10].find((n) => n * base >= rough)! * base
  const low = Math.floor(min / step) * step,
    high = Math.ceil(max / step) * step
  const ticks = Math.round((high - low) / step)
  const color = colors[metrics.indexOf(metric)]
  const coords = points(current, low, high, 600, 240)
  const line = path(coords)
  const peak = current.indexOf(Math.max(...current))
  const index = Math.min(hover ?? peak, current.length - 1)
  const [x, y] = coords[index]
  const short = monthName(month, true),
    oldShort = monthName(prev, true)
  return (
    <section className="panel trend">
      <div className="heading">
        <label className="select title">
          {labels[metric]} trend <ChevronDown size={16} />
          <select
            aria-label="Chart metric"
            value={metric}
            onChange={(e) => setMetric(e.target.value as Metric)}
          >
            {metrics.map((k) => (
              <option key={k} value={k}>
                {labels[k]}
              </option>
            ))}
          </select>
        </label>
        <label className="select compact">
          {weekly ? 'Weekly' : 'Daily'}
          <ChevronDown size={14} />
          <select
            aria-label="Frequency"
            value={weekly ? 'w' : 'd'}
            onChange={(e) => {
              setWeekly(e.target.value === 'w')
              setHover(null)
            }}
          >
            <option value="d">Daily</option>
            <option value="w">Weekly</option>
          </select>
        </label>
      </div>
      <div className="legend">
        <span>
          <i style={{ background: color }} />
          {monthName(month)}
        </span>
        {!!before.length && (
          <button aria-pressed={compare} onClick={() => setCompare(!compare)}>
            <i />
            {monthName(prev)}
          </button>
        )}
      </div>
      <div
        className={'plot ' + (weekly ? 'weekly' : '')}
        role="slider"
        tabIndex={0}
        aria-label={labels[metric] + ' by ' + (weekly ? 'week' : 'day')}
        aria-valuemin={1}
        aria-valuemax={current.length}
        aria-valuenow={index + 1}
        aria-valuetext={format(metric, current[index])}
        onPointerMove={(e) => {
          const box = e.currentTarget.getBoundingClientRect()
          setHover(
            Math.max(
              0,
              Math.min(
                current.length - 1,
                Math.round(((e.clientX - box.left) / box.width) * (current.length - 1)),
              ),
            ),
          )
        }}
        onPointerDown={(e) => {
          if (e.pointerType === 'mouse') return
          const box = e.currentTarget.getBoundingClientRect()
          setHover(
            Math.max(
              0,
              Math.min(
                current.length - 1,
                Math.round(((e.clientX - box.left) / box.width) * (current.length - 1)),
              ),
            ),
          )
        }}
        onPointerLeave={(e) => {
          if (e.pointerType === 'mouse') setHover(null)
        }}
        onBlur={() => setHover(null)}
        onKeyDown={(e) => {
          if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
            e.preventDefault()
            setHover(
              Math.min(current.length - 1, Math.max(0, index + (e.key === 'ArrowLeft' ? -1 : 1))),
            )
          }
        }}
      >
        {Array.from({ length: ticks + 1 }, (_, i) => {
          const v = high - step * i
          return (
            <div className="gridline" key={i} style={{ top: (i / ticks) * 100 + '%' }}>
              <span>
                {metric === 'orders' ? '' : '$'}
                {Math.abs(v) >= 1000 ? +(v / 1000).toFixed(1) + 'k' : +v.toFixed(2)}
              </span>
            </div>
          )
        })}
        <svg viewBox="0 0 600 240" preserveAspectRatio="none" aria-hidden>
          <Fill color={color} id={id} />
          <path fill={'url(#' + id + ')'} d={line + 'L600 240H0Z'} />
          {showOld && (
            <path
              d={path(points(old, low, high, (600 * (old.length - 1)) / (current.length - 1), 240))}
              fill="none"
              stroke="#afb1b9"
              strokeWidth="1.9"
              strokeDasharray="5 6"
              strokeLinecap="round"
              vectorEffect="non-scaling-stroke"
            />
          )}
          <path
            d={line}
            fill="none"
            stroke={color}
            strokeWidth="2.8"
            vectorEffect="non-scaling-stroke"
            strokeLinecap="round"
          />
        </svg>
        {current.map((_, i) =>
          weekly || [0, 4, 9, 14, 19, 24, current.length - 1].includes(i) ? (
            <span className="tick" key={i} style={{ left: (100 * i) / (current.length - 1) + '%' }}>
              {weekly ? 'W' + (i + 1) : short + ' ' + (i + 1)}
            </span>
          ) : null,
        )}
        <div
          className={'marker ' + (hover === null ? 'peak' : '')}
          style={{ left: x / 6 + '%', top: y / 2.4 + '%', color }}
        >
          <div className="dot" />
          <div
            className="tip"
            style={{ transform: 'translateX(' + (x > 520 ? '-90%' : x < 80 ? '-10%' : '-50%') + ')' }}
          >
            {hover !== null && (
              <small>{weekly ? 'Week ' + (index + 1) : short + ' ' + (index + 1)}</small>
            )}
            {format(metric, current[index])}
            {hover !== null && showOld && index < old.length && (
              <small>
                {oldShort} · {format(metric, old[index])}
              </small>
            )}
          </div>
        </div>
      </div>
    </section>
  )
}
export function Channels({ rows, onOpen }: { rows: Row[]; onOpen: (s?: string) => void }) {
  const channels = groups(rows)
    .filter((r) => r.sales > 0)
    .sort((a, b) => b.sales - a.sales)
  const total = channels.reduce((n, c) => n + c.sales, 0)
  const [hover, setHover] = useState<number | null>(null)
  const focus = channels[hover ?? -1]
  let angle = 0
  return (
    <section className="panel channels">
      <div className="heading">
        <h2>Sales by channel</h2>
        <button className="icon" aria-label="View all channels" onClick={() => onOpen()}>
          <Open size={18} />
        </button>
      </div>
      {total > 0 ? (
        <>
          <div className="ring">
            <svg viewBox="0 0 180 180">
              {channels.map((c, i) => {
                const start = angle
                angle += (c.sales / total) * 360
                const gap = channels.length === 1 ? 0 : Math.min(2, (angle - start) * 0.25)
                return (
                  <circle
                    key={c.source}
                    cx="90"
                    cy="90"
                    r="77"
                    fill="none"
                    stroke={palette[i % palette.length]}
                    strokeWidth={focus === c ? 25 : 21}
                    opacity={focus && focus !== c ? 0.55 : 1}
                    pathLength="360"
                    strokeDasharray={angle - start - gap + ' 360'}
                    transform={'rotate(' + (start - 90 + gap / 2) + ' 90 90)'}
                    onMouseEnter={() => setHover(i)}
                    onMouseLeave={() => setHover(null)}
                    onClick={() => onOpen(c.source)}
                  />
                )
              })}
            </svg>
            <div>
              <span>{focus ? focus.source : 'Net sales'}</span>
              <strong>
                {(focus?.sales ?? total).toLocaleString('en-US', {
                  style: 'currency',
                  currency: 'USD',
                  notation: 'compact',
                  maximumFractionDigits: 2,
                })}
              </strong>
            </div>
          </div>
          <div className="channel-list">
            {channels.map((c, i) => (
              <button
                key={c.source}
                onMouseEnter={() => setHover(i)}
                onMouseLeave={() => setHover(null)}
                onClick={() => onOpen(c.source)}
              >
                <i style={{ background: palette[i % palette.length] }} />
                <Logo name={c.source} />
                <span>{c.source}</span>
                <b>{money(c.sales)}</b>
                <small>{((c.sales / total) * 100).toFixed(1)}%</small>
              </button>
            ))}
          </div>
        </>
      ) : (
        <p className="empty">No positive channel sales for this month.</p>
      )}
    </section>
  )
}
