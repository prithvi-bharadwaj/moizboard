import { useState, type FormEvent } from 'react'
import {
  CheckCircle2,
  ChevronRight,
  Clock3,
  Download,
  Pencil,
  RotateCcw,
  Upload,
} from 'lucide-react'
import { Logo } from './charts'
import { Dialog } from './connect'
import { days, download, monthName, portable, totals, type Row } from './data'
import { PL, type Report } from './reports'
import {
  balanceKeys,
  channels,
  closeCSV,
  hasTimingMatch,
  inputLabels,
  latePayment,
  parseBalance,
  paymentRef,
  reconcile,
  readControls,
  sampleInputs,
  usd,
  type Balances,
  type Books,
  type Check,
} from './closeData'
import './close.css'

type Props = { report: Report; sample: boolean; brand?: string }
type Session = { books: Books; applied: boolean }
const memory = new Map<string, Session>()

function initialState(
  rows: Row[],
  month: string,
  sample: boolean,
  key: string,
  brand: string,
): Session {
  const cached = memory.get(key)
  if (cached) return cached
  if (sample)
    return {
      books: Object.fromEntries(
        channels(rows).map((c) => [c.source, sampleInputs(c, month, brand)]),
      ),
      applied: false,
    }
  if (!portable)
    try {
      const saved = JSON.parse(localStorage.getItem(key) || 'null')
      if (
        saved?.books &&
        Object.values(saved.books as Books).every(
          (entry) => entry && balanceKeys.every((k) => Number.isSafeInteger(entry[k])),
        )
      )
        return { books: saved.books, applied: false }
    } catch {
      /* Storage can be unavailable in a private browser. */
    }
  return { books: {}, applied: false }
}

function Mark({ delta }: { delta: number | null }) {
  if (delta === null) return <span className="cl-pending">Add input</span>
  return delta === 0 ? (
    <span className="cl-matched">
      <CheckCircle2 size={14} />
      Matched
    </span>
  ) : (
    <span className="cl-warning">
      {delta > 0 ? '+' : ''}
      {usd(delta)}
    </span>
  )
}

function Review({
  check,
  month,
  sample,
  applied,
  close,
  save,
}: {
  check: Check
  month: string
  sample: boolean
  applied: boolean
  close: () => void
  save: (entry: Balances, timing: boolean) => void
}) {
  const { source, entry, expected, bankDelta, ledgerDelta } = check
  const [edit, setEdit] = useState(!entry)
  const [error, setError] = useState('')
  const timing = hasTimingMatch(check, month, sample)
  const submit = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    const inputs = new FormData(e.currentTarget)
    try {
      const next = Object.fromEntries(
        balanceKeys.map((k) => [k, parseBalance(String(inputs.get(k)))]),
      ) as Balances
      save(next, applied && next.ending === entry?.ending)
    } catch (e) {
      setError((e as Error).message)
    }
  }
  return (
    <Dialog title={source + ' · ' + monthName(month, true)} close={close}>
      <div className="cl-review">
        {edit || !entry ? (
          <form onSubmit={submit}>
            <p>
              Compare {usd(check.sales)} of net sales with {sample ? 'sample' : 'your'} ledger and
              bank totals. Use matching USD sales deposits and enter 0 for no activity.
            </p>
            {balanceKeys.map((k) => (
              <label key={k}>
                {inputLabels[k]}
                <input
                  name={k}
                  inputMode="decimal"
                  required
                  autoComplete="off"
                  defaultValue={entry ? (entry[k] / 100).toFixed(2) : ''}
                />
              </label>
            ))}
            {error && (
              <p role="alert" className="error">
                {error}
              </p>
            )}
            <button className="btn dark">Save and reconcile</button>
          </form>
        ) : (
          <>
            <dl>
              <div>
                <dt>Channel net sales</dt>
                <dd>{usd(check.sales)}</dd>
              </div>
              <div>
                <dt>Ledger net sales</dt>
                <dd>{usd(entry.ledger)}</dd>
              </div>
              <div className="cl-total">
                <dt>Ledger difference</dt>
                <dd>
                  <Mark delta={ledgerDelta} />
                </dd>
              </div>
              <div>
                <dt>Fees withheld</dt>
                <dd>{usd(-entry.withheld)}</dd>
              </div>
              <div>
                <dt>Opening unsettled</dt>
                <dd>{usd(entry.opening)}</dd>
              </div>
              <div>
                <dt>Closing unsettled</dt>
                <dd>{usd(-entry.ending)}</dd>
              </div>
              <div className="cl-total">
                <dt>Expected deposits</dt>
                <dd>{usd(expected!)}</dd>
              </div>
              <div>
                <dt>Bank deposits</dt>
                <dd>{usd(entry.bank)}</dd>
              </div>
              <div className="cl-total">
                <dt>Bank difference</dt>
                <dd>
                  <Mark delta={bankDelta} />
                </dd>
              </div>
            </dl>
            {(timing || applied) && (
              <div className={'cl-evidence' + (applied ? ' done' : '')}>
                <b>
                  <Clock3 size={17} /> {applied ? 'Timing applied' : 'Payout found'} ·{' '}
                  {usd(latePayment)}
                </b>
                <p>
                  Sample transfer {paymentRef} cleared Dec 2.{' '}
                  {applied ? 'The amount is included in' : 'Add the transfer to'} the Nov 30
                  unsettled balance. Net profit stays the same.
                </p>
              </div>
            )}
            {timing && (
              <button
                className="btn dark"
                onClick={() => save({ ...entry, ending: entry.ending + latePayment }, true)}
              >
                Apply payout timing
              </button>
            )}
            <button className="btn" onClick={() => setEdit(true)}>
              <Pencil />
              Edit inputs
            </button>
          </>
        )}
      </div>
    </Dialog>
  )
}

function ControlImport({
  report,
  close,
  save,
}: {
  report: Report
  close: () => void
  save: (books: Books) => void
}) {
  const { rows, month } = report
  const [error, setError] = useState('')
  const [batch, setBatch] = useState<Books | null>(null)
  const template = [
    'date,source,type,amount',
    ...channels(rows).flatMap((c) =>
      balanceKeys.map((k) =>
        [month + '-' + (k === 'opening' ? '01' : days(month)), c.source, k, ''].join(','),
      ),
    ),
  ].join('\r\n')
  return (
    <Dialog title="Import reconciliation inputs" close={close}>
      {batch ? (
        <>
          <p>
            Replace the {monthName(month)} ledger and bank inputs for{' '}
            {Object.keys(batch).join(', ')}? Other channels and P&L amounts stay unchanged.
          </p>
          <button className="btn dark" onClick={() => save(batch)}>
            Save and reconcile
          </button>
        </>
      ) : (
        <>
          <p>
            Use the template for {monthName(month)}. Match the sales channel names and enter all
            five types for each channel you include. Enter zero for no activity.
          </p>
          <button
            className="btn"
            onClick={() => download('close-inputs-' + month + '.csv', template)}
          >
            <Download /> Download template
          </button>
          <p>
            Repeat ledger, withheld or bank rows to total individual USD postings. Use negative
            amounts for reversals. Include one opening and one ending unsettled balance per channel.
          </p>
          <label className="upload">
            <Upload size={18} /> Select CSV
            <input
              type="file"
              accept="text/csv,.csv"
              onChange={async (e) => {
                const file = e.currentTarget.files?.[0]
                e.currentTarget.value = ''
                if (!file) return
                try {
                  if (file.size > 4000000) throw Error('Choose a CSV smaller than 4 MB.')
                  setBatch(readControls(await file.text(), month, rows))
                } catch (err) {
                  setError((err as Error).message)
                }
              }}
            />
          </label>
          {error && (
            <p role="alert" className="error">
              {error}
            </p>
          )}
        </>
      )}
    </Dialog>
  )
}

export default function Close(props: Props) {
  const storageKey =
    'daybook.close.v1.' +
    (props.sample ? 'demo.' : 'imported.') +
    (props.brand || 'native') +
    '.' +
    props.report.month
  return <MonthlyClose {...props} storageKey={storageKey} key={storageKey} />
}

function MonthlyClose({
  report,
  sample,
  storageKey,
  brand = 'native',
}: Props & { storageKey: string }) {
  const { rows, month } = report
  const [{ books, applied }, setState] = useState(() =>
    initialState(rows, month, sample, storageKey, brand),
  )
  const [selected, select] = useState('')
  const [exported, setExported] = useState(false)
  const [importing, setImporting] = useState(false)
  const [temporary, setTemporary] = useState(portable)
  const { checks, matched, total, missing, ready } = reconcile(rows, books)
  const first = checks.find((c) => c.bankDelta !== 0 || c.ledgerDelta !== 0)
  const review = checks.find((c) => c.source === selected)
  const complete = checks.length > 0 && checks.every((c) => !!c.entry)
  const heading = !checks.length
    ? 'Add sales data'
    : !first
      ? ready
        ? 'Ready for review'
        : 'Check missing expenses'
      : !first.entry
        ? 'Add settlement inputs'
        : first.source +
          ' · ' +
          usd(Math.abs(first.bankDelta || first.ledgerDelta || 0)) +
          (first.bankDelta ? ' bank gap' : ' ledger gap')
  const store = (next: Session) => {
    setExported(false)
    memory.set(storageKey, next)
    setState(next)
    if (!sample && !portable)
      try {
        localStorage.setItem(storageKey, JSON.stringify(next))
      } catch {
        setTemporary(true)
      }
  }
  const reset = () => {
    setExported(false)
    memory.delete(storageKey)
    setState(initialState(rows, month, true, storageKey, brand))
  }
  const sum = (field: 'bank' | 'ending' | 'withheld') =>
    complete ? usd(checks.reduce((n, c) => n + c.entry![field], 0)) : '—'
  return (
    <div className="cl-work">
      <section className={'panel cl-hero' + (ready ? ' done' : '')}>
        <div
          className="cl-ring"
          style={{
            background:
              'conic-gradient(' +
              (ready ? '#138b72' : '#ef672f') +
              ' ' +
              (total ? (matched / total) * 100 : 0) +
              '%,#eae7df 0)',
          }}
        >
          <b>
            {matched}/{total}
          </b>
        </div>
        <div className="cl-message" role="status">
          <small>
            {monthName(month)} · {matched} of {total} checks matched
          </small>
          <h2>{heading}</h2>
          <p>
            {!checks.length
              ? 'Import channel revenue to start.'
              : first
                ? !first.entry
                  ? 'Enter the ledger and bank totals for each channel.'
                  : first.bankDelta
                    ? 'Compare the payout statement with the bank posting date.'
                    : 'Compare ledger sales with channel sales after returns and discounts.'
                : missing.length
                  ? 'Unreported costs include ' + missing.join(', ') + '.'
                  : applied
                    ? 'Amazon’s $4,820 cleared Dec 2. Profit is unchanged.'
                    : 'Channel sales and deposits agree with the supplied records.'}
          </p>
        </div>
        {first ? (
          <button className="btn dark" onClick={() => select(first.source)}>
            {first.entry ? 'Review gap' : 'Enter inputs'}
            <ChevronRight />
          </button>
        ) : (
          <button
            className="btn dark"
            onClick={() =>
              document.querySelector('.cl-work .pl')?.scrollIntoView({ block: 'start' })
            }
          >
            Review P&L
          </button>
        )}
      </section>
      <section className="panel cl-recon">
        <div className="heading">
          <h2>Reconciliation</h2>
          {!sample && !!checks.length && (
            <button className="btn cl-import" onClick={() => setImporting(true)}>
              <Upload />
              Import inputs
            </button>
          )}
          <button
            className="btn"
            onClick={() => {
              download(
                'moizboard-' + (sample ? 'demo-' + brand + '-' : '') + 'close-' + month + '.csv',
                closeCSV(rows, books, month, sample, applied, sample ? brand : ''),
              )
              setExported(true)
            }}
          >
            <Download />
            Export close
          </button>
        </div>
        {exported && (
          <p className="cl-exported" role="status">
            <CheckCircle2 size={17} />
            CSV exported · {monthName(month)} P&L and reconciliation
          </p>
        )}
        <div className="cl-stats">
          {[
            ['Net sales', usd(Math.round(totals(rows).sales * 100))],
            ['Fees withheld', sum('withheld')],
            ['Unsettled at close', sum('ending')],
            ['Bank deposits', sum('bank')],
          ].map(([name, value]) => (
            <div key={name}>
              <small>{name}</small>
              <strong>{value}</strong>
            </div>
          ))}
        </div>
        <div className="cl-table">
          <div className="cl-grid cl-head">
            <span>Channel</span>
            <span>Net sales</span>
            <span>Ledger</span>
            <span>Expected</span>
            <span>Deposited</span>
            <span>Bank</span>
            <span />
          </div>
          {checks.map((c) => (
            <button
              className={'cl-grid' + (c.entry && (c.bankDelta || c.ledgerDelta) ? ' cl-flag' : '')}
              key={c.source}
              onClick={() => select(c.source)}
            >
              <span className="cl-source">
                <Logo name={c.source} />
                {c.source}
              </span>
              <span>{usd(c.sales)}</span>
              <span>
                <Mark delta={c.ledgerDelta} />
              </span>
              <span>{c.entry ? usd(c.expected!) : '—'}</span>
              <span>{c.entry ? usd(c.entry.bank) : '—'}</span>
              <span>
                <Mark delta={c.bankDelta} />
              </span>
              <ChevronRight size={16} />
            </button>
          ))}
        </div>
        <div className="cl-footer">
          <p>
            Expected deposits equal net sales less withheld fees, plus opening unsettled balances,
            less closing balances.{' '}
            {sample
              ? 'Sample ledger and bank records reset on reload.'
              : temporary
                ? 'Inputs stay in memory until reload.'
                : 'Inputs are saved by channel and month in this browser.'}{' '}
            Edits only affect this review.
          </p>
          {sample && (
            <button className="cl-reset" onClick={reset}>
              <RotateCcw size={14} />
              Reset demo
            </button>
          )}
        </div>
      </section>
      <PL {...report} />
      {importing && (
        <ControlImport
          report={report}
          close={() => setImporting(false)}
          save={(batch) => {
            store({ books: { ...books, ...batch }, applied: false })
            setImporting(false)
          }}
        />
      )}
      {review && (
        <Review
          check={review}
          month={month}
          sample={sample}
          applied={review.source === 'Amazon' && applied}
          close={() => select('')}
          save={(entry, timing) => {
            store({
              books: { ...books, [review.source]: entry },
              applied: review.source === 'Amazon' ? timing : applied,
            })
            select('')
          }}
        />
      )}
    </div>
  )
}
