import { ArrowDown, ArrowUp, GitFork, Minus, Star, TrendUp, Warning } from '@phosphor-icons/react'
import { easeLabels, riskLabels, type RankedRepository } from '../domain/repository'
import { formatCompactNumber } from '../utils/format'
import { RankSparkline } from './RankSparkline'

interface RepositoryMetaProps {
  repository: RankedRepository
  compact?: boolean
}

function RankMovement({ change }: { change: number | null }) {
  if (change === null) return <span className="rank-movement is-new">新</span>
  if (change > 0) return <span className="rank-movement is-up"><ArrowUp size={13} />{change}</span>
  if (change < 0) return <span className="rank-movement is-down"><ArrowDown size={13} />{Math.abs(change)}</span>
  return <span className="rank-movement"><Minus size={13} />0</span>
}

export function RepositoryMeta({ repository, compact = false }: RepositoryMetaProps) {
  const momentum = repository.signals.stars24h === null
    ? `${repository.signals.starsPerDay.toFixed(1)}/日基線`
    : `+${formatCompactNumber(repository.signals.stars24h)}/24h`

  const { chart, githubTrending: trending } = repository.research

  return (
    <div className={compact ? 'repo-meta is-compact' : 'repo-meta'}>
      <span title="總 stars"><Star size={16} weight="fill" />{formatCompactNumber(repository.stars)}</span>
      <span title="總 forks"><GitFork size={16} />{formatCompactNumber(repository.forks)}</span>
      <span className="momentum" title="star 動能"><TrendUp size={16} />{momentum}</span>
      {!compact && <RankMovement change={repository.rankChange} />}
      {!compact && chart?.recent && <RankSparkline ranks={chart.recent} />}
      {chart?.days === 1 && <span className="trending-badge" title="今日首次進入本榜">新上榜</span>}
      {chart && chart.streak >= 3 && (
        <span
          className="chart-badge"
          title={`${chart.firstSeen} 首次上榜，累計 ${chart.days} 日，最高第 ${chart.bestRank} 名`}
        >
          連續 {chart.streak} 日
        </span>
      )}
      {trending && (trending.leadDays || trending.listed) && (
        <span
          className="trending-badge"
          title={trending.leadDays
            ? `本榜比 GitHub Trending 日榜早 ${trending.leadDays} 日收錄`
            : '今日同時在 GitHub Trending 日榜'}
        >
          {trending.leadDays ? `早 Trending ${trending.leadDays} 日` : 'Trending 同榜'}
        </span>
      )}
      {repository.research.ease && (
        <span className={`ease-badge is-${repository.research.ease.level}`} title="上手難度，由 Jev 根據 README 判斷">
          {easeLabels[repository.research.ease.level]}
        </span>
      )}
      {repository.research.hackerNews && (
        <a
          className="hn-badge"
          href={repository.research.hackerNews.url}
          target="_blank"
          rel="noreferrer"
          title={`Hacker News：${repository.research.hackerNews.points} 分、${repository.research.hackerNews.comments} 則評論`}
        >
          HN {repository.research.hackerNews.points}
        </a>
      )}
      {repository.research.risks?.length ? (
        <span className="risk-badge" title="由 Jev 判斷，詳情見研究摘要的「採用前注意」">
          <Warning size={13} weight="bold" aria-hidden="true" />
          {repository.research.risks.map((risk) => riskLabels[risk]).join('、')}
        </span>
      ) : null}
    </div>
  )
}
