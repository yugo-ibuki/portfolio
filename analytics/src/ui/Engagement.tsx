import { MousePointer2 } from 'lucide-react'
import type { DashboardData } from '../types'
import {
  aggregateEngagement,
  aggregateGithubProjects,
  fullDate,
  number,
  visibleTime,
} from './metrics'
import type { EngagementTotals } from './metrics'

const fields = (totals: EngagementTotals) => [
  { label: '計測した閲覧数', value: number(totals.views), unit: '件' },
  { label: '平均滞在時間', value: visibleTime(totals.averageVisibleMs) },
  {
    label: '平均スクロール到達率',
    value: totals.averageScrollDepth === null ? '—' : `${totals.averageScrollDepth.toFixed(1)}%`,
  },
  { label: 'GitHubクリック', value: number(totals.githubClicks), unit: '回' },
  { label: 'メールクリック', value: number(totals.contactClicks), unit: '回' },
]

export function Engagement({
  rows,
  projects,
  selected,
}: {
  rows: DashboardData['engagement']
  projects: DashboardData['githubProjects']
  selected: string | null
}) {
  const { totals, pages } = aggregateEngagement(rows, selected)
  const githubProjects = aggregateGithubProjects(projects, selected)
  return (
    <section className="panel engagement-panel" aria-labelledby="engagement-title">
      <div className="panel-heading">
        <div>
          <p className="eyebrow">ENGAGEMENT</p>
          <h2 id="engagement-title">閲覧とリンクの利用</h2>
        </div>
        <span className="unit-label">{selected ? fullDate(selected) : '期間全体'} · 独自計測</span>
      </div>
      {totals ? (
        <>
          <dl className="engagement-summary">
            {fields(totals).map((field) => (
              <div key={field.label}>
                <dt>{field.label}</dt>
                <dd>
                  {field.value}
                  {field.unit && <span>{field.unit}</span>}
                </dd>
              </div>
            ))}
          </dl>
          <div className="engagement-definitions">
            <p>
              滞在時間はタブが表示されていた時間です。スクロール到達率は、各閲覧で最も下まで進んだ位置の平均です。
            </p>
            <p>
              平均はサイト側で計測できた閲覧だけで算出します。Cloudflareのページビューとは件数が異なる場合があります。
            </p>
          </div>
          <div className="engagement-section-heading">
            <h3>ページ別の利用</h3>
            <span>{number(pages.length)} ページ</span>
          </div>
          <div className="engagement-pages">
            {pages.map((page) => (
              <article className="engagement-page" key={page.path}>
                <h4 title={page.path}>{page.path}</h4>
                <dl>
                  {fields(page).map((field) => (
                    <div key={field.label}>
                      <dt>{field.label}</dt>
                      <dd>
                        {field.value}
                        {field.unit && <span>{field.unit}</span>}
                      </dd>
                    </div>
                  ))}
                </dl>
              </article>
            ))}
          </div>
        </>
      ) : (
        <div className="engagement-empty">
          <MousePointer2 size={22} />
          <strong>計測データなし</strong>
          <p>{selected ? 'この日' : 'この期間'}の記録はありません。当日分は翌日から表示します。</p>
        </div>
      )}
      {totals && (
        <div className="engagement-projects">
          <div className="engagement-section-heading">
            <h3>GitHubのリンク先</h3>
            <span>クリック数</span>
          </div>
          {githubProjects.length ? (
            <ul>
              {githubProjects.map((project) => (
                <li key={project.label}>
                  <span>{project.label === 'profile' ? 'プロフィール' : project.label}</span>
                  <strong>
                    {number(project.value)}
                    <small>回</small>
                  </strong>
                </li>
              ))}
            </ul>
          ) : (
            <p className="empty-inline">GitHubへのクリックはありません。</p>
          )}
          <p className="panel-note">
            メールクリックはメールリンクを押した回数です。実際にメールを送信したかどうかは計測していません。
          </p>
        </div>
      )}
    </section>
  )
}
