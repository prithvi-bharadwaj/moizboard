import { brands } from './founderData'
import { useState } from 'react'
import { Share, Check, ChevronRight } from 'lucide-react'
import { Dialog } from './connect'
import { Logo } from './charts'
import { demoMonth, monthName } from './data'

// Only sample selections can be shared. Never include user-entered text, rows or credentials.
export const routes: Record<string, string> = {
  Overview: 'overview',
  'Monthly P&L': 'profit',
  Retention: 'retention',
  'Sales channels': 'channels',
  Marketing: 'marketing',
  Expenses: 'expenses',
  'Daily brief': 'brief',
  Portfolio: 'portfolio',
  'Monthly close': 'close',
  Inventory: 'inventory',
  Retail: 'retail',
}
export function readRoute() {
  const query = new URLSearchParams(location.search)
  const page = Object.keys(routes).find((k) => routes[k] === query.get('view')) || 'Overview'
  const date = query.get('month') || ''
  const month = /^20\d\d-(0[1-9]|1[0-2])$/.test(date) && date <= demoMonth ? date : demoMonth
  const days = query.get('days') === '30' ? 30 : query.get('days') === '60' ? 60 : 90
  const metric = query.get('metric')
  const channel = query.get('channel') || ''
  const scenario = Number(query.get('spend') ?? 10)
  const index = Number(query.get('cohort') ?? 0)
  return {
    film: query.get('watch') === '1',
    brand:
      page === 'Retention'
        ? brands[0].id
        : brands.find((b) => b.id === query.get('brand'))?.id || brands[0].id,
    index: Number.isInteger(index) && index >= 0 && index < 5 ? index : 0,
    scenario: scenario >= -30 && scenario <= 50 && scenario % 5 === 0 ? scenario : 10,
    weekly: query.get('period') === 'week',
    compare: query.get('compare') !== 'off',
    page,
    month,
    days,
    auto: query.get('auto') !== 'off',
    metric: metric === 'orders' || metric === 'profit' || metric === 'aov' ? metric : 'sales',
    filter: [
      'Caskers.com',
      'Gift orders',
      'Corporate',
      'Shopify',
      'Amazon',
      'TikTok Shop',
      'Wholesale',
      'Meta Ads',
      'Google Ads',
      'TikTok Ads',
    ].includes(channel)
      ? channel
      : '',
  } as const
}
export function ShareView({ page, month }: { page: string; month: string }) {
  const [state, setState] = useState('')
  async function share() {
    const url = location.href
    try {
      if (navigator.share && matchMedia('(pointer: coarse)').matches) {
        await navigator.share({
          title: 'Moizboard · ' + page,
          text: monthName(month) + ' · Demo with fictional data',
          url,
        })
      } else {
        await navigator.clipboard.writeText(url)
        setState('copied')
        setTimeout(() => setState(''), 2000)
      }
    } catch (e) {
      if ((e as Error).name !== 'AbortError') setState('manual')
    }
  }
  return (
    <>
      <button
        className="btn share"
        aria-label="Share this demo view"
        title="Share this demo view"
        onClick={share}
      >
        {state === 'copied' ? <Check /> : <Share />}
        <span>Share</span>
      </button>
      {state === 'copied' && (
        <span className="copied" role="status">
          Link copied
        </span>
      )}
      {state === 'manual' && (
        <Dialog close={() => setState('')} title="Share this view">
          <p>Copy the link to this sample report.</p>
          <input
            className="copy"
            aria-label="Report URL"
            readOnly
            value={location.href}
            onFocus={(e) => e.target.select()}
          />
        </Dialog>
      )}
    </>
  )
}

const responses = [
  {
    q: 'Why did profit grow while contribution per order fell?',
    a: 'Profit rose $41,297 to $186,307 as orders grew by 3,779 (26.7%). That lifted total contribution by $66,155. Contribution per order fell $0.77 to $20.37 as average order value fell $2.52. Higher overhead and taxes absorbed $24,858 of the gain.',
    next: 'Check the $31,371 increase in Meta spend against the additional orders before attributing growth to ads.',
    page: 'Monthly P&L',
  },
  {
    q: 'Are more customers choosing to reorder?',
    a: 'The 90-day repeat rate rose from 46% to 49% for July and August buyers. Manual reorders fell from 1,600 to 1,480 buyers (40% to 37%). Automatic-only renewals doubled from 240 to 480 buyers.',
    next: 'Start with deodorant. Its manual repeat rate fell from 42% to 32%. Compare both groups over the same 90 days.',
    page: 'Retention',
  },
  {
    q: 'How exposed are we to Meta?',
    a: 'Meta accounted for $179,463 of $312,376 in ad spend. A 10% increase with flat sales and other costs would reduce net profit by $17,946. Shared costs prevent a reliable estimate of Meta’s standalone profit.',
    next: 'Compare Meta-attributed revenue with its share of spend. This scenario holds orders constant.',
    page: 'Marketing',
  },
]
export function RecordedClaude({ close, go }: { close: () => void; go: (page: string) => void }) {
  const [index, setIndex] = useState(0)
  const answer = responses[index]
  return (
    <Dialog title="Claude analysis" drawer close={close}>
      <small>Native · November 2026 · Recorded demo</small>
      <div className="conversation">
        {responses.map((r, i) => (
          <button key={i} className="prompt" aria-pressed={index === i} onClick={() => setIndex(i)}>
            {r.q}
          </button>
        ))}
        <div className="answer">
          <Logo name="Claude" />
          <div>
            {answer.a}
            <p>{answer.next}</p>
            <button className="btn" onClick={() => go(answer.page)}>
              Open {answer.page}
              <ChevronRight />
            </button>
          </div>
        </div>
      </div>
      <small>
        Generated with Claude from fictional data and edited for clarity. Live chat is available in
        the connected app.
      </small>
    </Dialog>
  )
}
