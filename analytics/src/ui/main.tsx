import React, { useEffect, useState } from 'react'
import { createRoot } from 'react-dom/client'
import {
  ArrowDownRight,
  ArrowUpRight,
  CalendarDays,
  ChartNoAxesCombined,
  ChevronRight,
  CircleAlert,
  Globe2,
  LoaderCircle,
  RefreshCw,
} from 'lucide-react'
import '@fontsource-variable/manrope'
import type { Breakdown, Daily, DashboardData } from '../types'
import {
  aggregate,
  calendarDays,
  collectionTime,
  comparison,
  fullDate,
  number,
  shortDate,
  sourceLabel,
  sum,
} from './metrics'
import './style.css'
import { Engagement } from './Engagement'

const colors = ['#217b70', '#a5b9ac', '#aaa1c6', '#dfb88c', '#7d9eb8', '#d3d7d2']
const countryNames = new Intl.DisplayNames(['ja'], { type: 'region' })
const countryLabel = (label: string) => {
  if (!label) return '不明'
  try {
    return /^[A-Z]{2}$/.test(label) ? `${countryNames.of(label)} · ${label}` : label
  } catch {
    return label
  }
}

function BreakdownList({
  items,
  denominator,
  kind = 'default',
  limit = 7,
}: {
  items: Breakdown[]
  denominator: number
  kind?: 'source' | 'country' | 'default'
  limit?: number
}) {
  const [isExpanded, setIsExpanded] = useState(false)
  const shown = isExpanded ? items : items.slice(0, limit)
  return items.length ? (
    <>
      <div className="breakdown-list">
        {shown.map((item) => {
          const share = denominator > 0 ? (item.value / denominator) * 100 : 0
          const label =
            kind === 'source'
              ? sourceLabel(item.label)
              : kind === 'country'
                ? countryLabel(item.label)
                : item.label || '不明'
          return (
            <div className="breakdown-row" key={item.label}>
              <div className="row-label" title={label}>
                {label}
              </div>
              <div className="row-value">
                {number(item.value)}
                <span>{share.toFixed(1)}%</span>
              </div>
              <div className="row-track">
                <i style={{ width: `${Math.min(100, share)}%` }} />
              </div>
            </div>
          )
        })}
      </div>
      {items.length > limit && (
        <button className="text-button expand" onClick={() => setIsExpanded(!isExpanded)}>
          {isExpanded ? '折りたたむ' : `すべて表示（${items.length}件）`}
          <ChevronRight size={14} />
        </button>
      )}
    </>
  ) : (
    <p className="empty-inline">この期間のデータはありません。</p>
  )
}

function TrafficChart({
  dates,
  days,
  selected,
  onSelect,
}: {
  dates: string[]
  days: Daily[]
  selected: string | null
  onSelect: (date: string | null) => void
}) {
  const [focused, setFocused] = useState<string | null>(null)
  const sources = aggregate(days, 'referrers')
  const unknown = sources.find((item) => !item.label.trim())
  const top = sources
    .filter((item) => item.label.trim())
    .slice(0, unknown ? 4 : 5)
    .map((item) => item.label)
  if (unknown) top.push(unknown.label)
  const sourceKeys = [...top, ...(sources.length > top.length ? ['__others'] : [])]
  const byDate = new Map(days.map((day) => [day.date, day]))
  const peak = 2 * Math.ceil(Math.max(1, ...days.map((day) => day.visits)) / 2)
  const active = byDate.get(focused ?? selected ?? '')
  const tickStep = dates.length < 10 ? 2 : Math.ceil((dates.length - 1) / 5)
  return (
    <div className="traffic-chart">
      <label className="day-select">
        日別の内訳を見る
        <select
          aria-label="詳細を表示する日"
          value={selected ?? ''}
          onChange={(event) => onSelect(event.target.value || null)}
        >
          <option value="">期間全体</option>
          {dates.map((date) => (
            <option key={date} value={date}>
              {fullDate(date)} ·{' '}
              {byDate.has(date) ? `${number(byDate.get(date)!.visits)} 訪問` : '欠測'}
            </option>
          ))}
        </select>
      </label>
      <div className="chart-legend">
        {sourceKeys.map((source, i) => (
          <span key={source}>
            <i style={{ background: colors[i] }} />
            {source === '__others' ? 'その他' : sourceLabel(source)}
          </span>
        ))}
        <span>
          <i className="missing-key" />
          欠測
        </span>
      </div>
      <div className="chart-area">
        <div className="chart-scale">
          <span>{number(peak)}</span>
          <span>{number(Math.round(peak / 2))}</span>
          <span>0</span>
        </div>
        <div className={`chart-bars ${dates.length > 45 ? 'dense' : ''}`}>
          {dates.map((date, index) => {
            const day = byDate.get(date)
            const values = sourceKeys.map((source) =>
              day
                ? day.referrers
                    .filter((item) =>
                      source === '__others' ? !top.includes(item.label) : item.label === source
                    )
                    .reduce((total, item) => total + item.value, 0)
                : 0
            )
            const label = day
              ? `${fullDate(date)}: ${number(day.visits)}訪問。${day.referrers.map((item) => `${sourceLabel(item.label)} ${number(item.value)}`).join('、')}`
              : `${fullDate(date)}: 欠測`
            return (
              <div className="chart-column" key={date}>
                <button
                  className={`bar-button ${!day ? 'is-missing' : ''} ${selected === date ? 'is-selected' : ''}`}
                  aria-label={label}
                  aria-pressed={selected === date}
                  onMouseEnter={() => setFocused(date)}
                  onMouseLeave={() => setFocused(null)}
                  onFocus={() => setFocused(date)}
                  onBlur={() => setFocused(null)}
                  onKeyDown={(event) => {
                    if (!['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(event.key)) return
                    event.preventDefault()
                    const buttons = event.currentTarget
                      .closest('.chart-bars')
                      ?.querySelectorAll<HTMLButtonElement>('.bar-button')
                    const next =
                      event.key === 'Home'
                        ? 0
                        : event.key === 'End'
                          ? dates.length - 1
                          : Math.min(
                              dates.length - 1,
                              Math.max(0, index + (event.key === 'ArrowRight' ? 1 : -1))
                            )
                    buttons?.[next]?.focus()
                  }}
                  onClick={() => onSelect(selected === date ? null : date)}
                >
                  {day &&
                    values.map((value, i) => (
                      <span
                        key={sourceKeys[i]}
                        style={{ height: `${(value / peak) * 100}%`, background: colors[i] }}
                      />
                    ))}
                  {day?.visits === 0 && <span className="zero-mark" />}
                </button>
                <span className="x-label">
                  {index === 0 ||
                  index === dates.length - 1 ||
                  (index % tickStep === 0 && dates.length - 1 - index >= tickStep * 0.75)
                    ? shortDate(date)
                    : ''}
                </span>
              </div>
            )
          })}
        </div>
      </div>
      <div className="chart-readout" aria-live="polite">
        {active ? (
          <>
            <strong>{fullDate(active.date)}</strong>
            <span>{number(active.visits)} 訪問</span>
            {active.referrers.map((item) => (
              <span key={item.label}>
                {sourceLabel(item.label)} <b>{number(item.value)}</b>
              </span>
            ))}
          </>
        ) : focused || selected ? (
          <>
            <strong>{fullDate((focused ?? selected)!)}</strong>
            <span>欠測 · 取得済みデータがありません</span>
          </>
        ) : (
          <span>
            棒にカーソルを合わせると内訳を表示。選択すると、その日の詳細に切り替わります。
          </span>
        )}
      </div>
    </div>
  )
}

function Performance({ dates, days }: { dates: string[]; days: Daily[] }) {
  const [inspected, setInspected] = useState<string | null>(null)
  const values = days.filter((day) => day.lcpMs !== null)
  const max = Math.max(4000, ...values.map((day) => day.lcpMs!))
  const byDate = new Map(days.map((day) => [day.date, day]))
  return (
    <section className="panel performance-panel">
      <div className="panel-heading">
        <div>
          <p className="eyebrow">WEB VITALS</p>
          <h2>ページの表示速度</h2>
        </div>
        <span className="unit-label">日別 p75 LCP</span>
      </div>
      {values.length ? (
        <>
          <div className="lcp-chart">
            <div className="lcp-guide" style={{ bottom: `${(2500 / max) * 100}%` }}>
              <span>良好の目安 2.5秒</span>
            </div>
            {dates.map((date) => {
              const value = byDate.get(date)?.lcpMs
              return (
                <div key={date} className="lcp-column">
                  {value != null && (
                    <button
                      className={`lcp-dot ${value <= 2500 ? 'good' : value <= 4000 ? 'moderate' : 'poor'}`}
                      style={{ bottom: `${(value / max) * 100}%` }}
                      onFocus={() => setInspected(date)}
                      onMouseEnter={() => setInspected(date)}
                      onClick={() => setInspected(date)}
                      aria-label={`${fullDate(date)} p75 LCP ${(value / 1000).toFixed(2)}秒`}
                      title={`${fullDate(date)} · ${(value / 1000).toFixed(2)}秒`}
                    />
                  )}
                </div>
              )
            })}
          </div>
          <div className="lcp-dates">
            <span>{shortDate(dates[0])}</span>
            <span>{shortDate(dates[dates.length - 1])}</span>
          </div>
          {inspected && byDate.get(inspected)?.lcpMs != null && (
            <p className="lcp-readout" aria-live="polite">
              {fullDate(inspected)} · p75 LCP{' '}
              <strong>{(byDate.get(inspected)!.lcpMs! / 1000).toFixed(2)}秒</strong>
            </p>
          )}
          <p className="panel-note">
            各日の読み込み時間の75パーセンタイル。点がない日は未取得です。期間全体の p75
            ではありません。
          </p>
        </>
      ) : (
        <div className="performance-empty">
          <ChartNoAxesCombined size={24} />
          <strong>LCPデータはまだありません</strong>
          <p>取得後、日別の表示速度をここに表示します。</p>
        </div>
      )}
    </section>
  )
}

function Dashboard({ data }: { data: DashboardData }) {
  const [selected, setSelected] = useState<string | null>(null)
  const [pathTab, setPathTab] = useState<'entries' | 'pages'>('entries')
  const [systemTab, setSystemTab] = useState<'browsers' | 'os'>('browsers')
  useEffect(() => setSelected(null), [data])
  const dates = calendarDays(data.start, data.end)
  const isComplete = data.days.length === dates.length && data.previous.length === dates.length
  const hasData = data.days.length > 0
  const visits = sum(data.days, 'visits')
  const pageViews = sum(data.days, 'pageViews')
  const previousVisits = sum(data.previous, 'visits')
  const previousViews = sum(data.previous, 'pageViews')
  const pagesPerVisit = visits > 0 ? pageViews / visits : 0
  const previousRatio = previousVisits > 0 ? previousViews / previousVisits : 0
  const scope = selected ? data.days.filter((day) => day.date === selected) : data.days
  const scopeVisits = sum(scope, 'visits')
  const isSelectedMissing = selected !== null && scope.length === 0
  const latest = data.days
    .map((day) => day.collectedAt)
    .sort()
    .at(-1)
  const missing = dates.length - data.days.length
  const sampled = data.days.filter((day) => day.sampled).length
  const hasUnknownSampling = data.days.some((day) => day.sampled === null)
  const cards = [
    {
      label: '訪問数',
      value: hasData ? number(visits) : '—',
      unit: 'visits',
      previous: comparison(visits, previousVisits, isComplete),
      delta: visits - previousVisits,
    },
    {
      label: 'ページビュー',
      value: hasData ? number(pageViews) : '—',
      unit: 'views',
      previous: comparison(pageViews, previousViews, isComplete),
      delta: pageViews - previousViews,
    },
    {
      label: '1訪問あたりの閲覧',
      value: visits ? pagesPerVisit.toFixed(2) : '—',
      unit: 'pages / visit',
      previous: visits ? comparison(pagesPerVisit, previousRatio, isComplete) : '訪問データなし',
      delta: pagesPerVisit - previousRatio,
    },
  ]
  return (
    <>
      <div className="data-meta">
        <span>
          <CalendarDays size={14} />
          {fullDate(data.start)} — {fullDate(data.end)}
          <span className="timezone">JST</span>
        </span>
        <span>{latest ? `最終取得 ${collectionTime(latest)} JST` : '取得済みデータなし'}</span>
      </div>
      {(missing > 0 || sampled > 0 || hasUnknownSampling) && (
        <div className="data-notice">
          <CircleAlert size={16} />
          <span>
            {missing > 0 &&
              `対象${dates.length}日のうち${missing}日が欠測です。数値は取得できた日の合計です。`}
            {sampled > 0 && ` ${sampled}日はサンプリングされたデータです。`}
            {hasUnknownSampling && ' サンプリングの有無を確認できない日があります。'}
          </span>
        </div>
      )}
      <div className="summary-grid">
        {cards.map((card) => (
          <section className="metric-card" key={card.label}>
            <span className="metric-label">{card.label}</span>
            <div className="metric-value">
              {card.value}
              <span>{card.unit}</span>
            </div>
            <p className={`metric-comparison ${isComplete && card.delta > 0 ? 'positive' : ''}`}>
              {isComplete &&
                card.delta !== 0 &&
                (card.delta > 0 ? <ArrowUpRight size={14} /> : <ArrowDownRight size={14} />)}
              {hasData ? card.previous : '取得済みデータなし'}
            </p>
          </section>
        ))}
      </div>
      <section className="panel traffic-panel">
        <div className="panel-heading">
          <div>
            <p className="eyebrow">TRAFFIC OVER TIME</p>
            <h2>訪問の推移</h2>
          </div>
          <span className="unit-label">参照元別 · 訪問数</span>
        </div>
        <TrafficChart dates={dates} days={data.days} selected={selected} onSelect={setSelected} />
      </section>
      <div className="scope-heading">
        <div>
          <span className="scope-dot" />
          <h2>{selected ? `${fullDate(selected)} の内訳` : '期間の内訳'}</h2>
          <span>
            {isSelectedMissing
              ? '欠測'
              : !hasData
                ? '取得済みデータなし'
                : `${number(scopeVisits)} 訪問`}
          </span>
        </div>
        {selected && (
          <button className="text-button" onClick={() => setSelected(null)}>
            期間全体に戻る <ChevronRight size={14} />
          </button>
        )}
      </div>
      <div className="detail-grid">
        <section className="panel">
          <div className="panel-heading">
            <div>
              <p className="eyebrow">ACQUISITION</p>
              <h2>どこから来たか</h2>
            </div>
            <span className="unit-label">訪問数・構成比</span>
          </div>
          <BreakdownList
            items={aggregate(scope, 'referrers')}
            denominator={scopeVisits}
            kind="source"
          />
          <p className="panel-note">
            構成比の分母はすべての訪問です。参照元を特定できない訪問も含みます。
          </p>
        </section>
        <section className="panel">
          <div className="panel-heading">
            <div>
              <p className="eyebrow">CONTENT</p>
              <h2>読まれているページ</h2>
            </div>
          </div>
          <div className="tabs" aria-label="ページの集計方法">
            <button
              className={pathTab === 'entries' ? 'active' : ''}
              onClick={() => setPathTab('entries')}
              aria-pressed={pathTab === 'entries'}
            >
              最初に開いたページ
            </button>
            <button
              className={pathTab === 'pages' ? 'active' : ''}
              onClick={() => setPathTab('pages')}
              aria-pressed={pathTab === 'pages'}
            >
              閲覧されたページ
            </button>
          </div>
          <BreakdownList
            items={aggregate(scope, pathTab)}
            denominator={pathTab === 'entries' ? scopeVisits : sum(scope, 'pageViews')}
          />
          <p className="panel-note">
            {pathTab === 'entries'
              ? '訪問開始時のパス別の訪問数。'
              : 'パス別のページビュー数。同じ訪問での複数閲覧を含みます。'}
          </p>
        </section>
        <section className="panel">
          <div className="panel-heading">
            <div>
              <p className="eyebrow">AUDIENCE</p>
              <h2>訪問者の地域</h2>
            </div>
            <Globe2 size={18} className="subtle-icon" />
          </div>
          <BreakdownList
            items={aggregate(scope, 'countries')}
            denominator={scopeVisits}
            kind="country"
            limit={5}
          />
        </section>
        <section className="panel">
          <div className="panel-heading">
            <div>
              <p className="eyebrow">ENVIRONMENT</p>
              <h2>利用環境</h2>
            </div>
          </div>
          <div className="environment-grid">
            <div>
              <h3>デバイス</h3>
              <BreakdownList
                items={aggregate(scope, 'devices')}
                denominator={scopeVisits}
                limit={4}
              />
            </div>
            <div>
              <div className="tabs compact">
                <button
                  className={systemTab === 'browsers' ? 'active' : ''}
                  onClick={() => setSystemTab('browsers')}
                  aria-pressed={systemTab === 'browsers'}
                >
                  ブラウザ
                </button>
                <button
                  className={systemTab === 'os' ? 'active' : ''}
                  onClick={() => setSystemTab('os')}
                  aria-pressed={systemTab === 'os'}
                >
                  OS
                </button>
              </div>
              <BreakdownList
                items={aggregate(scope, systemTab)}
                denominator={scopeVisits}
                limit={4}
              />
            </div>
          </div>
        </section>
      </div>
      <Engagement
        rows={data.engagement ?? []}
        projects={data.githubProjects ?? []}
        selected={selected}
      />
      <Performance dates={dates} days={data.days} />
      <footer>
        <span>PORTFOLIO / ANALYTICS</span>
        <p>
          訪問数は外部からの流入や参照元のないアクセスを数えます。同じ人の複数回の訪問を含みます。
        </p>
        <span>日本標準時（JST）</span>
      </footer>
    </>
  )
}

function App() {
  const [period, setPeriod] = useState(7)
  const [end, setEnd] = useState('')
  const [data, setData] = useState<DashboardData | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [isLoading, setIsLoading] = useState(true)
  const [retry, setRetry] = useState(0)
  useEffect(() => {
    const controller = new AbortController()
    setIsLoading(true)
    setError(null)
    const query = new URLSearchParams({ days: String(period), ...(end ? { end } : {}) })
    fetch(`/api/dashboard?${query}`, { signal: controller.signal })
      .then(async (response) => {
        if (!response.ok)
          throw new Error(
            response.status === 401 || response.status === 403
              ? 'アクセスが許可されていません。認証状態を確認してください。'
              : 'データを読み込めませんでした。時間をおいて再試行してください。'
          )
        return response.json() as Promise<DashboardData>
      })
      .then((result) => {
        setData(result)
        setIsLoading(false)
      })
      .catch((reason: unknown) => {
        if (controller.signal.aborted) return
        setError(reason instanceof Error ? reason.message : 'データを読み込めませんでした。')
        setIsLoading(false)
      })
    return () => controller.abort()
  }, [period, end, retry])
  const maxEnd = data?.today
    ? new Date(new Date(`${data.today}T00:00:00Z`).getTime() - 86400000).toISOString().slice(0, 10)
    : undefined
  return (
    <div className="app-shell">
      <header className="product-header">
        <a className="brand" href="/" aria-label="Analytics ホーム">
          <span className="brand-icon">
            <ChartNoAxesCombined size={19} strokeWidth={1.8} />
          </span>
          <span>
            portfolio<span className="brand-separator">/</span>
            <strong>analytics</strong>
          </span>
        </a>
        <div className={`status ${data?.isDemo ? 'demo' : ''}`}>
          <span />
          {data?.isDemo ? 'デモデータ' : data ? '非公開ダッシュボード' : '非公開'}
        </div>
      </header>
      <main>
        <div className="page-heading">
          <div>
            <p className="eyebrow">Y-IBUKI91.APP</p>
            <h1>アクセス解析</h1>
            <p className="page-description">訪問・ページ閲覧・表示速度</p>
          </div>
          <div className="period-controls">
            <div className="period-switch" aria-label="集計日数">
              {[7, 28, 90].map((days) => (
                <button
                  key={days}
                  className={period === days ? 'active' : ''}
                  onClick={() => setPeriod(days)}
                  aria-pressed={period === days}
                >
                  {days}日間
                </button>
              ))}
            </div>
            <label className="date-control">
              <CalendarDays size={15} />
              <span className="sr-only">集計終了日</span>
              <input
                type="date"
                aria-label="集計終了日"
                value={end || data?.end || ''}
                max={maxEnd}
                onChange={(event) => setEnd(event.target.value)}
              />
            </label>
          </div>
        </div>
        {data?.isDemo && (
          <div className="demo-notice">
            <span>DEMO</span>表示を確認するためのサンプルです。実際のアクセスではありません。
          </div>
        )}
        {error ? (
          <section className="state-panel" role="alert">
            <CircleAlert size={28} />
            <h2>データを表示できません</h2>
            <p>{error}</p>
            <button className="retry-button" onClick={() => setRetry(retry + 1)}>
              <RefreshCw size={15} />
              再試行
            </button>
          </section>
        ) : isLoading ? (
          <section className="state-panel" role="status">
            <LoaderCircle className="spinner" size={26} />
            <h2>データを読み込んでいます</h2>
            <p>日別の集計を確認しています。</p>
          </section>
        ) : (
          data && <Dashboard data={data} />
        )}
      </main>
    </div>
  )
}

createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>
)
