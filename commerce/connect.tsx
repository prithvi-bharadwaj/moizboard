import { useState, useRef, useEffect, type ReactNode } from 'react'
import {
  Upload,
  Download,
  ArrowUp,
  Check,
  X,
  Database,
  ChevronRight,
  RefreshCw,
  LoaderCircle,
} from 'lucide-react'
import { Logo } from './charts'
import {
  portable,
  reportForClaude,
  groups,
  parseCSV,
  monthName,
  offset,
  download,
  csvHeader,
  type Row,
} from './data'
import { findings, type Report } from './reports'

export type Status = Record<string, { required: string[]; ready: boolean }>
export async function api(path: string, body: object = {}) {
  if (portable) throw Error('This preview has no server connection.')
  const response = await fetch('./api/' + path, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  })
  if (!response.headers.get('content-type')?.includes('application/json'))
    throw Error('Run the local Moizboard server to enable this feature.')
  const result = await response.json()
  if (!response.ok) throw Error(result.error || 'Server error')
  return result
}
export function Dialog({
  children,
  close,
  title,
  drawer = false,
}: {
  children: ReactNode
  close: () => void
  title: string
  drawer?: boolean
}) {
  const ref = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    const d = ref.current!
    d.showModal()
    return () => d.close()
  }, [])
  return (
    <dialog
      className={drawer ? 'drawer' : ''}
      ref={ref}
      onCancel={close}
      onClick={(e) => {
        if (e.target === ref.current) close()
      }}
    >
      <div className="dialog-content">
        <div className="heading">
          <h2>
            {drawer && <Logo name="Claude" />}
            {title}
          </h2>
          <button className="icon" aria-label="Close" onClick={close}>
            <X size={20} />
          </button>
        </div>
        {children}
      </div>
    </dialog>
  )
}
type ConnectorProps = {
  status: Status
  month: string
  saved: Row[]
  save: (incoming: Row[]) => void
  remove: (name: string) => void
}
const descriptions: Record<string, string> = {
  Amazon: 'US marketplace orders and sales',
  QuickBooks: 'Mapped monthly expense accounts',
  Shopify: 'Orders, sales, discounts and returns',
  WooCommerce: 'Orders, sales, discounts and returns',
  'Meta Ads': 'Daily advertising spend',
  'Google Ads': 'Search and display spend',
  Stripe: 'Payment processing fees',
  Claude: 'Ask questions about your monthly results',
}
export function Connect({ status, month, saved, save, remove }: ConnectorProps) {
  const [active, setActive] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const [batch, setBatch] = useState<Row[]>([])
  const [range, setRange] = useState(month)
  const [clear, setClear] = useState('')
  const select = (k: string) => {
    setError('')
    setBatch([])
    setActive(k)
    setRange(month)
    setClear('')
  }
  const sources = [...new Set(saved.map((r) => r.source))]
  const connected = Object.keys(descriptions).filter((k) => k !== 'Claude' && status[k]?.ready)
  const syncAll = active === 'Sync accounts'
  const sync = async () => {
    setBusy(true)
    setError('')
    try {
      const records: Row[] = []
      for (const source of syncAll ? connected : [active]) {
        try {
          const { rows } = await api('sync', { source, month: range })
          if (!rows.length) throw Error('No entries found for this month.')
          records.push(...rows)
        } catch (e) {
          throw Error(source + ' — ' + (e as Error).message + ' No changes saved.')
        }
      }
      setBatch(records)
    } catch (e) {
      setError((e as Error).message)
    } finally {
      setBusy(false)
    }
  }
  const periods = [...new Set(batch.map((r) => r.date.slice(0, 7)))].sort()
  const ready = syncAll || status[active]?.ready
  return (
    <>
      {connected.length > 1 && (
        <button className="btn dark batch" onClick={() => select('Sync accounts')}>
          <RefreshCw />
          Sync configured accounts
        </button>
      )}
      <section className="panel importer">
        <Database />
        <div>
          <h2>Import a CSV</h2>
          <p>Bring in marketplace sales, fulfillment, COGS and operating costs from any source.</p>
        </div>
        <button className="btn" onClick={() => select('CSV')}>
          <Upload size={15} />
          Import CSV
        </button>
      </section>
      <div className="integrations">
        {Object.entries(descriptions).map(([name, description]) => (
          <button className="panel integration" key={name} onClick={() => select(name)}>
            <div>
              <Logo name={name} />
              <h2>{name}</h2>
              <ChevronRight size={16} />
            </div>
            <p>{description}</p>
            <small className={status[name]?.ready ? 'ready' : ''}>
              {status[name]?.ready ? (
                <>
                  <Check size={14} />
                  Configured
                </>
              ) : (
                'Set up'
              )}
            </small>
          </button>
        ))}
      </div>
      <section className="panel pl">
        <div className="heading">
          <h2>{portable ? 'In this preview' : 'Saved on this device'}</h2>
        </div>
        {!sources.length && <p className="empty">No imported data yet. Demo data stays separate.</p>}
        {sources.map((s) => (
          <div className="saved" key={s}>
            <b>{s}</b>
            <span>
              {[...new Set(saved.filter((r) => r.source === s).map((r) => r.date.slice(0, 7)))]
                .sort()
                .map((m) => monthName(m))
                .join(', ')}
            </span>
            <button
              onClick={() => {
                select('Remove data')
                setClear(s)
              }}
            >
              Remove
            </button>
          </div>
        ))}
      </section>
      {active && (
        <Dialog
          close={() => {
            if (!busy) select('')
          }}
          title={active === 'CSV' ? 'Import CSV' : active}
        >
          {clear ? (
            <>
              <p>Remove all {clear} records from this browser?</p>
              <button
                className="btn dark"
                onClick={() => {
                  remove(clear)
                  select('')
                }}
              >
                Remove records
              </button>
            </>
          ) : batch.length ? (
            <>
              <p>
                {batch.length} rows ·{' '}
                {groups(batch)
                  .map((g) => g.source)
                  .join(', ')}
              </p>
              <p>{periods.map((m) => monthName(m)).join(', ')}</p>
              <p>
                These rows will replace saved records for the same source and month. Other data stays
                intact.
              </p>
              <button
                className="btn dark"
                onClick={() => {
                  try {
                    save(batch)
                    select('')
                  } catch {
                    setError('Browser storage is full or blocked. No changes saved.')
                  }
                }}
              >
                Save and view overview
              </button>
            </>
          ) : active === 'CSV' ? (
            <>
              <p>
                Use the column names in the template. Include date, source and at least one numeric
                column. Use USD and positive amounts for expenses, discounts and refunds.
              </p>
              <button
                className="btn"
                onClick={() =>
                  download(
                    'moizboard-template.csv',
                    csvHeader +
                      '\n' +
                      month +
                      '-01,Amazon,12000,340,120,170,3000,900,290,0,0,0\n' +
                      month +
                      '-01,QuickBooks,0,0,0,0,0,0,0,0,1250,350\n',
                  )
                }
              >
                <Download size={15} />
                Download template
              </button>
              <label className="upload">
                <Upload size={20} /> Choose CSV file
                <input
                  type="file"
                  accept=".csv,text/csv"
                  onChange={async (e) => {
                    const file = e.target.files?.[0]
                    e.target.value = ''
                    if (!file) return
                    try {
                      setError('')
                      if (file.size > 4000000) throw Error('Choose a file smaller than 4 MB.')
                      setBatch(parseCSV(await file.text()))
                    } catch (error) {
                      setError((error as Error).message)
                    }
                  }}
                />
              </label>
              <p>
                Import only amounts that are missing from connected accounts. For example, leave payment
                fees blank if you sync them from Stripe.
              </p>
            </>
          ) : !syncAll && !status[active] ? (
            <p>
              {portable
                ? 'This offline preview uses sample data. Live sync and Claude chat run on the Moizboard server.'
                : 'Run npm run commerce to enable the local API.'}
            </p>
          ) : !ready ? (
            <>
              <p>
                Add these environment variables to <code>commerce/.env.local</code>, then restart the
                local server. See the commerce README for access requirements.
              </p>
              <pre>{status[active].required.map((k) => k + '=').join('\n')}</pre>
            </>
          ) : active === 'Claude' ? (
            <p>
              Claude is configured. Use Ask Claude to send your question and the selected report totals
              to Anthropic.
            </p>
          ) : (
            <>
              <p>{syncAll ? connected.join(', ') : descriptions[active]} · USD only</p>
              {active === 'QuickBooks' && (
                <p>Only mapped accounts are imported. Costs are dated to the last day of the month.</p>
              )}
              {active === 'Amazon' && (
                <p>
                  Amazon total sales are treated as gross sales. Add any unreported refunds and fees
                  separately.
                </p>
              )}
              <input type="month" value={range} onChange={(e) => setRange(e.target.value)} />
              <p>Sync complete months individually, including the previous month for comparisons.</p>
              <button className="btn dark" disabled={busy || !range} onClick={sync}>
                <RefreshCw size={15} className={busy ? 'spin' : ''} />
                {busy ? 'Fetching…' : 'Fetch report'}
              </button>
            </>
          )}
          {error && (
            <p className="error" role="alert">
              {error}
            </p>
          )}
        </Dialog>
      )}
    </>
  )
}
export function Chat({
  report,
  configured,
  close,
  demo,
}: {
  report: Report
  configured: boolean
  close: () => void
  demo: boolean
}) {
  const [input, setInput] = useState('')
  const [messages, setMessages] = useState<{ q: string; a?: string; error?: string }[]>([])
  const [busy, setBusy] = useState(false)
  const bottom = useRef<HTMLDivElement>(null)
  useEffect(() => {
    bottom.current?.scrollIntoView()
  }, [messages])
  if (portable)
    return (
      <Dialog title="Ask Claude" drawer close={close}>
        <small>Offline preview · Recorded response · November 2026</small>
        <div className="conversation">
          <p className="question">What drove the change in profit?</p>
          <div className="answer">
            <Logo name="Claude" />
            <span>{`Profit rose 41,297 to 186,307 from 145,010 in 2026-10, and sales rose 235,307. The source profit changes sum to that total.

Source profit gains: Shopify +51,053, TikTok Shop +35,242, Amazon +22,002, and Wholesale +9,946.

Offsets: Meta Ads -31,371, Google Ads -14,031, TikTok Ads -6,686, and QuickBooks -24,858 (overhead and tax).

Total ad spend rose 52,088, and the QuickBooks overhead and tax changes were 15,681 and 9,177. These movements are associated with the profit change in the data, but the report does not establish causation.

Shared costs sit in QuickBooks and are not allocated to channels, so I do not infer channel profits beyond the reported source figures. Blended margin rose 0.68 points to 14.50%.`}</span>
          </div>
        </div>
        <small>
          This example was generated by Claude from the November demo report. Live questions require the
          Moizboard server.
        </small>
      </Dialog>
    )
  const send = async (q: string) => {
    if (!q.trim() || busy || !configured) return
    setBusy(true)
    setMessages([...messages, { q }])
    setInput('')
    const { month, rows, before } = report
    try {
      const { answer } = await api('ask', {
        question: q,
        report: {
          demo,
          month,
          ...reportForClaude(rows, before),
          priorMonth: offset(month, -1),
          context: messages.filter((m) => m.a).slice(-3),
          note: 'Unreported fields default to zero. Source-specific totals exclude shared costs.',
        },
      })
      setMessages([...messages, { q, a: answer }])
    } catch (error) {
      setMessages([...messages, { q, error: (error as Error).message }])
    } finally {
      setBusy(false)
    }
  }
  return (
    <Dialog title="Ask Claude" drawer close={close}>
      <span className="muted">
        {monthName(report.month)} · {demo ? 'Demo data' : 'Imported data'}
      </span>
      <div className="conversation">
        {!messages.length && (
          <>
            <h3>What would you like to know?</h3>
            {configured ? (
              [
                'What drove the change in profit?',
                'Which channel grew fastest?',
                'Where could we improve margins?',
              ].map((q) => (
                <button className="prompt" key={q} onClick={() => send(q)}>
                  {q}
                  <ArrowUp size={15} />
                </button>
              ))
            ) : (
              <>
                <p>
                  Set up Claude in Integrations to ask questions. Here’s a local summary of your report.
                </p>
                {findings(report).map((t) => (
                  <p key={t}>{t}</p>
                ))}
              </>
            )}
          </>
        )}
        {messages.map((m, i) => (
          <div key={i}>
            <p className="question">{m.q}</p>
            <div className="answer">
              <Logo name="Claude" />
              {m.error ? (
                <span className="error">{m.error}</span>
              ) : m.a ? (
                <span>
                  {m.a
                    .split(/(\*\*[^*]+\*\*)/)
                    .map((part, j) => (j % 2 ? <strong key={j}>{part.slice(2, -2)}</strong> : part))}
                </span>
              ) : (
                <LoaderCircle className="spin" />
              )}
            </div>
          </div>
        ))}
        <div ref={bottom} />
      </div>
      <form
        onSubmit={(e) => {
          e.preventDefault()
          send(input)
        }}
      >
        <input
          aria-label="Question"
          placeholder="Ask about this month…"
          disabled={!configured}
          maxLength={2000}
          value={input}
          onChange={(e) => setInput(e.target.value)}
        />
        <button className="icon dark" disabled={!input.trim() || busy} aria-label="Send">
          <ArrowUp size={18} />
        </button>
      </form>
      <small>
        Sending shares questions, report totals and source names with Anthropic. Verify answers against
        the P&L.
      </small>
    </Dialog>
  )
}
