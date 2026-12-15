import { useEffect, useMemo, useState } from 'react'
import { createRoot } from 'react-dom/client'
import {
  UsersRound,
  Sunrise,
  Building2,
  ListChecks,
  Boxes,
  ShoppingBag,
  Play,
  CalendarDays,
  ChartNoAxesCombined,
  Check,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronsUpDown,
  CircleHelp,
  Download,
  FileSpreadsheet,
  LayoutDashboard,
  Megaphone,
  Menu,
  Plug,
  Settings,
  Store,
  Wallet,
  PanelLeftClose,
  PanelLeftOpen,
} from 'lucide-react'
import '@fontsource-variable/inter'
import './style.css'
import './mobile.css'
import { Briefing, Portfolio } from './Founder'
import { brandRows, brands } from './founderData'
import Close from './Close'
import { Inventory, Retail } from './Supply'
import { Trailer, hasTrailer } from './Trailer'
import { Retention, RetentionTeaser, AdScenario, Brief, ProfitBridge } from './analysis'
import { ShareView, RecordedClaude, readRoute, routes } from './sharing'
import type { WindowDays } from './cohorts'
import {
  showcase,
  portable,
  type Row,
  type Metric,
  totals,
  offset,
  monthName,
  demoMonth,
  labels,
  statement,
  costs,
  replaceMonths,
  download,
} from './data'
import { Trend, Channels, KPIs, Logo } from './charts'
import { PL, Insights, Breakdown } from './reports'
import { Chat, Dialog, Connect, api, type Status } from './connect'

const pages = [
  'Overview',
  'Monthly P&L',
  'Sales channels',
  'Marketing',
  'Expenses',
  'Integrations',
  'Settings',
  'Retention',
  'Daily brief',
  'Portfolio',
  'Monthly close',
  'Inventory',
  'Retail',
]
const icons = [
  LayoutDashboard,
  FileSpreadsheet,
  Store,
  Megaphone,
  Wallet,
  Plug,
  Settings,
  UsersRound,
  Sunrise,
  Building2,
  ListChecks,
  Boxes,
  ShoppingBag,
]
const storeData = new Map<string, string>()
const local = portable
  ? {
      getItem(key: string) {
        return storeData.get(key)
      },
      setItem(key: string, value: string) {
        storeData.set(key, value)
      },
    }
  : {
      getItem(key: string) {
        try {
          return localStorage.getItem(key)
        } catch {
          return null
        }
      },
      setItem(key: string, value: string) {
        localStorage.setItem(key, value)
      },
    }
type ImportedStore = { id: string; name: string; rows: Row[] }
const storage = 'daybook.stores.v1'
function loadStores(): ImportedStore[] {
  if (showcase) return []
  try {
    const stores = local.getItem(storage)
    if (stores) return JSON.parse(stores)
    return [
      {
        id: 'primary',
        name: local.getItem('daybook.name') || 'My store',
        rows: JSON.parse(local.getItem('daybook.rows.v1') || '[]'),
      },
    ]
  } catch {
    return [{ id: 'primary', name: 'My store', rows: [] }]
  }
}
const latest = (rows: Row[]) =>
  rows
    .map((r) => r.date.slice(0, 7))
    .sort()
    .at(-1)
function App() {
  const [initial] = useState(() => (showcase ? readRoute() : null))
  const [brand, setBrand] = useState(initial?.brand || brands[0].id)
  const selected = brands.find((b) => b.id === brand) ?? brands[0]
  const [index, setIndex] = useState(initial?.index ?? 0)
  const [scenario, setScenario] = useState(initial?.scenario ?? 10)
  const [weekly, setWeekly] = useState(initial?.weekly ?? false)
  const [compare, setCompare] = useState(initial?.compare ?? true)
  const [days, setDays] = useState<WindowDays>(initial?.days || 90)
  const [auto, setAuto] = useState(initial?.auto ?? true)

  const [stores, setStores] = useState(loadStores)
  const [activeStore, setActiveStore] = useState(() => local.getItem('daybook.active') || 'primary')
  const currentStore = stores.find((s) => s.id === activeStore) || stores[0]
  const saved = currentStore?.rows || []
  const name = currentStore?.name || 'My store'
  function updateStores(next: ImportedStore[]) {
    local.setItem(storage, JSON.stringify(next))
    setStores(next)
  }
  function updateCurrent(update: Partial<ImportedStore>) {
    updateStores(stores.map((s) => (s === currentStore ? { ...s, ...update } : s)))
  }
  const [sample, setSample] = useState(!saved.length)
  const [page, setPage] = useState(initial?.page || pages[0])
  const [month, setMonth] = useState(initial?.month || latest(saved) || demoMonth)
  const [metric, setMetric] = useState<Metric>(initial?.metric || 'sales')
  const [filter, setFilter] = useState(initial?.filter || '')
  const [modal, setModal] = useState(initial?.film && hasTrailer ? 'Trailer' : '')
  const [menu, setMenu] = useState(false)
  const [narrow, setNarrow] = useState(false)
  const [status, setStatus] = useState<Status>({})

  const [year, setYear] = useState(+month.slice(0, 4))
  const store = sample ? selected.name : name
  const hasCohorts = sample && brand === brands[0].id
  useEffect(() => {
    if (!showcase) return
    function restore() {
      const route = readRoute()
      setBrand(route.brand)
      setIndex(route.index)
      setScenario(route.scenario)
      setWeekly(route.weekly)
      setCompare(route.compare)
      setPage(route.page)
      setMonth(route.month)
      setFilter(route.filter)
      setMetric(route.metric)
      setDays(route.days)
      setAuto(route.auto)
      setModal(route.film && hasTrailer ? 'Trailer' : '')
      setMenu(false)
    }
    window.addEventListener('popstate', restore)
    return () => window.removeEventListener('popstate', restore)
  }, [])
  useEffect(() => {
    if (!showcase) return
    const params = new URLSearchParams()
    if (page !== 'Overview') params.set('view', routes[page])
    if (brand !== brands[0].id) params.set('brand', brand)
    if (modal === 'Trailer') params.set('watch', '1')
    if (month !== demoMonth) params.set('month', month)
    if (metric !== 'sales' && page === 'Overview') params.set('metric', metric)
    if (page === 'Marketing' && scenario !== 10) params.set('spend', String(scenario))
    if (page === 'Overview' && weekly) params.set('period', 'week')
    if (page === 'Overview' && !compare) params.set('compare', 'off')
    if (page === 'Retention') {
      if (index) params.set('cohort', String(index))
      if (days !== 90) params.set('days', String(days))
      if (!auto) params.set('auto', 'off')
    }
    if (filter && ['Sales channels', 'Marketing'].includes(page)) params.set('channel', filter)
    const url = location.pathname + (params.size ? '?' + params : '')
    if (readRoute().page !== page) history.pushState(null, '', url)
    else history.replaceState(null, '', url)
    document.title = 'Moizboard · ' + page + ' · ' + store + ' demo'
  }, [
    page,
    month,
    days,
    auto,
    metric,
    filter,
    scenario,
    index,
    weekly,
    compare,
    brand,
    modal,
    store,
  ])
  useEffect(() => {
    if (!portable)
      api('status')
        .then(setStatus)
        .catch(() => {})
  }, [])
  const go = (s: string, channel = '') => {
    setMenu(false)
    setModal('')
    setPage(s)
    setFilter(channel)
    window.scrollTo(0, 0)
  }
  const close = () => setModal('')
  const openStore = (item: ImportedStore) => {
    local.setItem('daybook.active', item.id)
    setActiveStore(item.id)
    setSample(false)
    setMonth(latest(item.rows) || demoMonth)
    go(item.rows.length ? 'Overview' : 'Integrations')
  }
  const save = (incoming: Row[]) => {
    const next = replaceMonths(saved, incoming)
    updateCurrent({ rows: next })
    setSample(false)
    setMonth(latest(incoming)!)
    go('Overview')
  }
  const remove = (source: string) => {
    const next = saved.filter((r) => r.source !== source)
    updateCurrent({ rows: next })
  }
  const prev = offset(month, -1)
  const report = useMemo(() => {
    const get = (m: string) => {
      if (page === 'Portfolio')
        return sample
          ? brands.flatMap((b) => brandRows(m, b.id))
          : stores.flatMap((b) => b.rows.filter((r) => r.date.startsWith(m)))
      return sample ? brandRows(m, brand) : saved.filter((r) => r.date.startsWith(m))
    }
    return { month, rows: get(month), before: get(prev) }
  }, [saved, sample, month, prev, brand, page, stores])
  const { rows, before } = report
  const current = totals(rows)
  const missing = [...costs]
    .filter((k) => !rows.some((r) => r[k] !== undefined))
    .map((k) => labels[k])
  const exportPL = () => {
    const older = totals(before)
    const csv = [
      'Line item (USD),' + month + ',' + prev,
      ...statement.map((k) =>
        [
          labels[k] + (k === 'margin' ? ' (%)' : ''),
          current[k].toFixed(2),
          before.length ? older[k].toFixed(2) : '',
        ].join(','),
      ),
    ]
    if (missing.length) csv.push('Unreported costs,' + missing.join(' / '))
    download('moizboard-' + (sample ? 'demo-' : '') + 'pnl-' + month + '.csv', csv.join('\r\n'))
  }
  const ask = () => {
    setMenu(false)
    setModal('Claude')
  }
  const nav = (i: number) => {
    const Icon = icons[i]
    return (
      <button
        key={i}
        title={pages[i]}
        className={'nav ' + (page === pages[i] ? 'active' : '')}
        onClick={() => go(pages[i])}
      >
        <Icon />
        <span>{pages[i]}</span>
      </button>
    )
  }
  const founderProps = {
    report,
    sample,
    go,
    brand: sample ? brand : currentStore.id,
    setBrand: sample
      ? setBrand
      : (id: string) => {
          setActiveStore(id)
          local.setItem('daybook.active', id)
        },
    imported: stores,
  }
  const storeProps = { report, sample, brand: sample ? brand : currentStore.id }
  const settings = page === 'Settings',
    integrations = page === 'Integrations'
  return (
    <div
      className={
        'app ' + (showcase ? 'showcase ' : '') + (narrow ? 'narrow ' : '') + (menu ? 'menu' : '')
      }
      onKeyDown={(e) => {
        if (e.key === 'Escape') setMenu(false)
      }}
    >
      {menu && <button className="scrim" aria-label="Close menu" onClick={() => setMenu(false)} />}
      <aside>
        <div className="brand">
          <img src="./moizboard.svg" alt="" />
          <span>Moizboard</span>
          <button
            className="icon collapse"
            aria-label="Toggle sidebar"
            onClick={() => setNarrow(!narrow)}
          >
            {narrow ? <PanelLeftOpen /> : <PanelLeftClose />}
          </button>
        </div>
        <button className="store" title="Switch workspace" onClick={() => setModal('Workspace')}>
          <b>{store.slice(0, 1).toUpperCase()}</b>
          <span>{store}</span>
          <ChevronsUpDown size={15} />
        </button>
        <div className="nav-group">Workspace</div>
        {nav(0)}
        {nav(8)}
        {nav(9)}
        <div className="nav-group">Finance</div>
        {nav(1)}
        {nav(10)}
        {nav(4)}
        <div className="nav-group">Operations</div>
        {nav(11)}
        {nav(12)}
        {hasCohorts && nav(7)}
        {nav(2)}
        {nav(3)}
        <div className="nav-group">Tools</div>
        <button className="nav" title={showcase ? 'Claude analysis' : 'Ask Claude'} onClick={ask}>
          <Logo name="Claude" />
          <span>{showcase ? 'Claude analysis' : 'Ask Claude'}</span>
        </button>
        {hasTrailer && (
          <button
            className="nav watch"
            title="Watch walkthrough"
            onClick={() => {
              setMenu(false)
              setModal('Trailer')
            }}
          >
            <Play /> <span>Watch walkthrough</span>
          </button>
        )}
        {!showcase && nav(5)}
        <div className="spacer" />
        <button className="nav" title="Help" onClick={() => setModal('About Moizboard')}>
          <CircleHelp />
          <span>{showcase ? 'About this demo' : 'Help & support'}</span>
        </button>
        {!showcase && nav(6)}
        {!showcase && (
          <button
            className="profile"
            onClick={() => setModal(showcase ? 'About Moizboard' : 'Workspace')}
          >
            <Store />
            <span>
              {store}
              <small>{sample ? 'Sample workspace' : 'Local workspace'}</small>
            </span>
            <ChevronsUpDown size={15} />
          </button>
        )}
      </aside>
      <main>
        <header>
          <button className="icon mobile" aria-label="Open menu" onClick={() => setMenu(true)}>
            <Menu />
          </button>
          <h1>
            {page === 'Overview' ? (
              <>
                <span className="wide-overview">Overview</span>
                <span className="mobile-brand">Moizboard</span>
              </>
            ) : page}
          </h1>
          <button
            className="badge"
            onClick={() => setModal(showcase ? 'About Moizboard' : 'Workspace')}
          >
            <i />
            {sample
              ? page === 'Portfolio'
                ? 'Sample data'
                : store + ' · Sample data'
              : 'Imported'}
          </button>
          {!integrations && !settings && (
            <div className="actions">
              <button
                className="btn"
                onClick={() => {
                  setYear(+month.slice(0, 4))
                  setModal('Select month')
                }}
              >
                <CalendarDays />
                {monthName(month)}
                <ChevronDown />
              </button>
              <button
                className="btn export"
                aria-label="Export P&L"
                title="Export monthly P&L as CSV"
                onClick={exportPL}
                disabled={!rows.length}
              >
                <Download />
                <span>Export</span>
              </button>
              {showcase && <ShareView page={page} month={month} />}
              <button className="btn dark" onClick={ask}>
                <Logo name="Claude" />
                {showcase ? 'Claude analysis' : 'Ask Claude'}
              </button>
            </div>
          )}
        </header>
        {page === 'Overview' && (
          <div className="jump">
            {hasTrailer && (
              <button onClick={() => setModal('Trailer')}>
                <Play size={16} />
                Watch demo
              </button>
            )}
            {[8, 10, 11, 12, 9].map((i) => {
              const Icon = icons[i]
              return (
                <button key={i} onClick={() => go(pages[i])}>
                  <Icon size={16} />
                  {pages[i]}
                </button>
              )
            })}
          </div>
        )}
        {integrations ? (
          <Connect {...{ status, month, saved, save, remove }} />
        ) : settings ? (
          <section className="panel settings">
            <h2>Workspace settings</h2>
            <p>
              {portable
                ? 'Changes last until the preview closes.'
                : 'Imported data is stored in this browser.'}{' '}
              Demo data stays separate from all imported brands.
            </p>
            <form
              onSubmit={(e) => {
                e.preventDefault()
                const v = String(new FormData(e.currentTarget).get('store')).trim()
                if (v) {
                  updateCurrent({ name: v })
                  setModal(showcase ? 'About Moizboard' : 'Workspace')
                }
              }}
            >
              <label>
                Imported store name
                <input name="store" maxLength={40} required defaultValue={name} />
              </label>
              <button className="btn dark">Save changes</button>
            </form>
            <button className="text-link" onClick={() => go('Integrations')}>
              Manage data sources <ChevronRight size={15} />
            </button>
          </section>
        ) : page === 'Portfolio' ? (
          <Portfolio {...founderProps} />
        ) : !rows.length ? (
          <section className="panel empty">
            <ChartNoAxesCombined />
            <h2>No records for {monthName(month)}</h2>
            <p>Choose another month or add your first data source.</p>
            <button className="btn dark" onClick={() => go('Integrations')}>
              Open integrations
            </button>
          </section>
        ) : (
          <>
            {!sample && (
              <p className="notice">
                Preliminary USD report. Unreported amounts count as zero.{' '}
                {!current.sales ? 'Check sales inputs. ' : ''}
                {missing.length ? 'Missing costs include ' + missing.join(', ') + '.' : ''}{' '}
                <button onClick={() => go('Integrations')}>Review sources</button>
              </p>
            )}
            {page === 'Daily brief' ? (
              <Briefing key={storeProps.brand + month} {...founderProps} />
            ) : page === 'Monthly close' ? (
              <Close {...storeProps} />
            ) : page === 'Inventory' ? (
              <Inventory key={storeProps.brand + month} {...storeProps} />
            ) : page === 'Retail' ? (
              <Retail key={storeProps.brand + month} {...storeProps} />
            ) : page === pages[0] ? (
              <>
                {sample && <Brief report={report} go={go} />}
                <KPIs {...report} {...{ metric, setMetric }} />
                <div className="split">
                  <Trend
                    {...report}
                    {...{ metric, setMetric, weekly, setWeekly, compare, setCompare }}
                    key={month}
                  />
                  <Channels rows={rows} onOpen={(s) => go('Sales channels', s)} />
                </div>
                <div className="split lower">
                  <PL {...report} open={() => go('Monthly P&L')} />
                  {hasCohorts ? (
                    <RetentionTeaser
                      month={month}
                      go={() => {
                        setIndex(0)
                        setDays(90)
                        setAuto(true)
                        go('Retention')
                      }}
                    />
                  ) : (
                    <Insights report={report} ask={ask} />
                  )}
                </div>
              </>
            ) : page === pages[1] ? (
              <>
                <ProfitBridge report={report} />
                <PL {...report} />
                <p className="note">
                  Costs and deductions are shown as positive amounts. Select a line item to see its
                  sources. Changes are relative to the previous month.
                </p>
              </>
            ) : page === 'Retention' && hasCohorts ? (
              <Retention
                key={month}
                {...{ month, days, auto, index, setIndex }}
                select={(d, a) => {
                  setAuto(a)
                  setDays(d)
                }}
              />
            ) : (
              <>
                {page === 'Marketing' && !filter && (
                  <AdScenario report={report} change={scenario} setChange={setScenario} />
                )}
                <Breakdown
                  key={page + month + storeProps.brand}
                  {...{ report, page, filter }}
                  choose={setFilter}
                  clear={() => setFilter('')}
                />
              </>
            )}
          </>
        )}
      </main>
      <nav className="dock" aria-label="Quick navigation">
        {[0, 1, ...(hasCohorts ? [7] : [2]), 3].map((i) => {
          const Icon = icons[i]
          return (
            <button
              key={i}
              aria-current={pages[i] === page ? 'page' : undefined}
              onClick={() => go(pages[i])}
            >
              <Icon size={21} />
              {i === 1 ? 'P&L' : i === 2 ? 'Channels' : i === 3 ? 'Ads' : pages[i]}
            </button>
          )
        })}
        <button onClick={ask}>
          <Logo name="Claude" />
          Claude
        </button>
      </nav>
      {modal === 'Trailer' ? (
        <Trailer close={close} />
      ) : modal === 'Claude' && showcase ? (
        <RecordedClaude
          close={close}
          go={(target) => {
            setBrand(brands[0].id)
            setMonth(demoMonth)
            setDays(90)
            setIndex(0)
            setScenario(10)
            setAuto(true)
            go(target)
          }}
        />
      ) : modal === 'Claude' ? (
        <Chat demo={sample} configured={!!status.Claude?.ready} report={report} close={close} />
      ) : (
        modal && (
          <Dialog title={modal} close={close}>
            {modal === 'Workspace' ? (
              <>
                {brands.map((b) => (
                  <button
                    key={b.id}
                    className="option"
                    onClick={() => {
                      if (!sample) setMonth(demoMonth)
                      setSample(true)
                      setBrand(b.id)
                      go('Overview')
                    }}
                  >
                    <Store size={19} />
                    <span>
                      {b.name}
                      <small>Demo workspace · fictional data</small>
                    </span>
                    {sample && brand === b.id && <Check size={18} />}
                  </button>
                ))}
                {!showcase && (
                  <>
                    {stores.map((item) => (
                      <button className="option" key={item.id} onClick={() => openStore(item)}>
                        <Store size={19} />
                        <span>
                          {item.name}
                          <small>Imported data · {item.rows.length} rows</small>
                        </span>
                        {!sample && item === currentStore && <Check size={18} />}
                      </button>
                    ))}
                    <button className="option" onClick={() => setModal('Add store')}>
                      + Add store
                    </button>
                  </>
                )}
              </>
            ) : modal === 'Add store' && !showcase ? (
              <form
                className="add-store"
                onSubmit={(e) => {
                  e.preventDefault()
                  const n = String(new FormData(e.currentTarget).get('store')).trim()
                  if (!n) return
                  const item = { name: n, id: crypto.randomUUID(), rows: [] }
                  updateStores([...stores, item])
                  openStore(item)
                }}
              >
                <label>
                  Store name
                  <input name="store" required maxLength={40} />
                </label>
                <button className="btn dark">Add store</button>
              </form>
            ) : modal === 'Select month' ? (
              <>
                <div className="heading year">
                  <button
                    className="icon"
                    disabled={year <= 2000}
                    onClick={() => setYear(year - 1)}
                    aria-label="Previous year"
                  >
                    <ChevronLeft />
                  </button>
                  {year}
                  <button
                    className="icon"
                    disabled={year >= 2099}
                    onClick={() => setYear(year + 1)}
                    aria-label="Next year"
                  >
                    <ChevronRight />
                  </button>
                </div>
                <div className="months">
                  {Array.from({ length: 12 }, (_, i) => {
                    const m = year + '-' + String(i + 1).padStart(2, '0')
                    return (
                      <button
                        className={m === month ? 'dark' : ''}
                        key={m}
                        disabled={
                          sample
                            ? m > demoMonth
                            : !(page === 'Portfolio' ? stores.flatMap((s) => s.rows) : saved).some(
                                (r) => r.date.startsWith(m),
                              )
                        }
                        onClick={() => {
                          setIndex(0)
                          setMonth(m)
                          close()
                        }}
                      >
                        {monthName(m, true)}
                      </button>
                    )
                  })}
                </div>
              </>
            ) : (
              <>
                <p>
                  {showcase
                    ? 'Native and Caskers are used as examples. All figures are fictional. This independent demo has no connection to either company or its accounts.'
                    : 'Moizboard brings monthly sales and expenses into one USD statement. Demo brands use fictional results.'}
                </p>
                <p>
                  Select a metric to update the chart. Toggle the dashed series to hide the prior
                  month. Open a channel to see costs assigned to it.
                </p>
                <p>
                  {showcase
                    ? 'The demo includes three recorded Claude analyses. The connected app uses React, TypeScript, Node.js and the Anthropic API, with read-only adapters for Shopify, WooCommerce, Amazon US, Stripe, Meta Ads, Google Ads and QuickBooks.'
                    : 'Insights are calculated locally. Ask Claude uses the API when configured. Manage connections and CSV uploads in Integrations.'}
                </p>
                {!showcase && (
                  <button className="btn dark" onClick={() => go('Integrations')}>
                    Open integrations
                  </button>
                )}
              </>
            )}
          </Dialog>
        )
      )}
    </div>
  )
}
createRoot(document.getElementById('root')!).render(<App />)
