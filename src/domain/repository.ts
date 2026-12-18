export type RepositoryCategory =
  | 'ai'
  | 'devtools'
  | 'web'
  | 'data'
  | 'security'
  | 'infra'
  | 'mobile'
  | 'desktop'
  | 'creative'
  | 'games'
  | 'learning'
  | 'other'

export interface GithubRepository {
  id: number
  nodeId: string
  name: string
  fullName: string
  owner: string
  ownerAvatarUrl: string
  url: string
  description: string
  language: string | null
  topics: string[]
  stars: number
  forks: number
  openIssues: number
  createdAt: string
  updatedAt: string
  pushedAt: string
  license: string | null
  archived: boolean
  fork: boolean
}

export interface RepositorySnapshot {
  capturedAt: string
  repositories: Array<{
    id: number
    fullName: string
    stars: number
    forks: number
    openIssues: number
    pushedAt: string
  }>
}

export interface RankingSignals {
  stars24h: number | null
  forks24h: number | null
  /** Stars per day blended from the 24h and 3-day windows; null without a baseline. */
  starVelocity?: number | null
  relativeGrowth: number | null
  acceleration7d: number | null
  /** Stars and forks gained over the last 7 days, weighted towards the most recent days. */
  sustained7d?: number
  /** New forks per new star over about a week; null below 200 new stars. */
  forkRatio7d?: number | null
  ageDays: number
  hoursSincePush: number
  starsPerDay: number
}

export interface ScoreBreakdown {
  starMomentum: number
  relativeGrowth: number
  acceleration: number
  forkMomentum: number
  developmentActivity: number
  freshness: number
  /** Sustained momentum over the last week; absent in documents before methodology 1.3.0. */
  sustained?: number
}

export interface RepositoryResearch {
  summary: string
  whyNow: string
  bestFor: string
  evidence: string[]
  cautions: string[]
  /** 'jev' when TypeSafe's Jev model chose the categories; absent means the keyword rules. */
  categorySource?: 'jev'
  /** Risks Jev judged likely. Shown as warnings only; they never change scores or ranks. */
  risks?: RiskFlag[]
  /** Sample of the most recent stargazers, checked for fake-star account patterns. */
  starAudit?: StarAudit
  /** Most visible Hacker News story linking to the repository in the last 14 days. */
  hackerNews?: HackerNewsExposure
  /** Short Chinese introduction written by DeepSeek. */
  introduction?: RepositoryIntroduction
  /** How someone starts using it, judged by Jev from the README. */
  ease?: RepositoryEase
  /** The account that owns the repository, from its public GitHub profile. */
  publisher?: PublisherProfile
  /** This ranking's own memory of the repository, from the stored daily history. */
  chart?: ChartHistory
  /** Whether GitHub's own daily Trending page lists the repository, and who listed it first. */
  githubTrending?: GithubTrendingStatus
}

export interface PublisherProfile {
  type: 'User' | 'Organization'
  createdAt: string
  publicRepos: number
  followers: number
}

export interface ChartHistory {
  /** First date (Hong Kong time) the repository entered the Top 50. */
  firstSeen: string
  /** Distinct dates on the chart, today included. */
  days: number
  /** Consecutive recorded dates on the chart ending today. */
  streak: number
  bestRank: number
  /** Rank on each of the last recorded days, oldest first and today last; null when off the chart. */
  recent?: Array<number | null>
}

export interface GithubTrendingStatus {
  listed: boolean
  /** First date it was seen on GitHub Trending since tracking began; null if never. */
  firstListed: string | null
  /** Days this ranking listed it before GitHub Trending did; null when unknown or not ahead. */
  leadDays: number | null
}

export interface GithubTrendingComparison {
  checkedAt: string
  /** Lead times are only claimed for repositories first charted on or after this date. */
  trackedSince: string
  /** Repositories on GitHub's daily Trending page when checked. */
  size: number
  /** Top 50 repositories that were not on it. */
  unlisted: number
}

export const easeLevels = ['ready', 'cli', 'code', 'reading'] as const
export type EaseLevel = typeof easeLevels[number]

export const easeLabels: Record<EaseLevel, string> = {
  ready: '下載即用',
  cli: '需用命令行',
  code: '需寫程式',
  reading: '閱讀資料'
}

export interface RepositoryEase {
  level: EaseLevel
  judgedAt: string
  /** Question version the label was judged with; older versions are judged again. */
  version?: number
  /** README warnings judged in the same request. */
  flags?: ReadmeFlag[]
}

export interface TrendSummary {
  text: string
  writtenAt: string
  source: 'deepseek'
}

export interface RepositoryIntroduction {
  text: string
  writtenAt: string
  source: 'deepseek'
  /** Prompt version the text was written with; older versions are rewritten. */
  version?: number
}

export interface RankedRepository extends GithubRepository {
  rank: number
  previousRank: number | null
  rankChange: number | null
  score: number
  categories: RepositoryCategory[]
  signals: RankingSignals
  scoreBreakdown: ScoreBreakdown
  research: RepositoryResearch
}

export interface RankingDocument {
  schemaVersion: 1
  generatedAt: string
  dataDate: string
  status: 'warmup' | 'live'
  source: 'github-live' | 'fixtures'
  methodologyVersion: string
  stats: {
    candidateCount: number
    rankedCount: number
    historyDays: number
  }
  /** DeepSeek's overview of what today's Top 20 have in common. */
  trend?: TrendSummary
  /** Tokens DeepSeek reported for the update that produced this document. */
  deepseekUsage?: { calls: number, promptTokens: number, completionTokens: number }
  /** The same totals added up over every update of this date (Hong Kong time). */
  deepseekUsageToday?: { updates: number, calls: number, promptTokens: number, completionTokens: number }
  /** Repositories that ranked in the Top 50 but were removed because their stars look farmed. */
  excluded?: ExcludedRepository[]
  /** How today's Top 50 compares with GitHub's own daily Trending page. */
  githubTrending?: GithubTrendingComparison
  repositories: RankedRepository[]
}

export type RankingPeriod = 'week' | 'month'

export const periodDays: Record<RankingPeriod, number> = { week: 7, month: 30 }

export interface PeriodRepository {
  rank: number
  id: number
  fullName: string
  owner: string
  ownerAvatarUrl: string
  url: string
  description: string
  language: string | null
  license: string | null
  topics: string[]
  stars: number
  forks: number
  categories: RepositoryCategory[]
  /** Stars gained in the period, scaled to its exact length when the baseline is older. */
  gain: number
  /** Days of data behind the gain; shorter than the period for repositories created inside it. */
  daysCovered: number
  /** Stars at the start of the period; 0 for repositories created inside it. */
  startStars: number
  /** Rank in today's Top 50, if it is there. */
  todayRank: number | null
  /** Chinese introduction, reused from today's Top 50 when available. */
  introduction?: string
}

export interface PeriodRanking {
  schemaVersion: 1
  generatedAt: string
  dataDate: string
  period: RankingPeriod
  /** Candidates that had a baseline for this period. */
  candidateCount: number
  repositories: PeriodRepository[]
}

export const categoryLabels: Record<RepositoryCategory, string> = {
  ai: 'AI',
  devtools: '開發工具',
  web: 'Web',
  data: '資料',
  infra: '雲端與基建',
  security: '安全',
  mobile: '手機應用',
  desktop: '桌面與系統',
  creative: '設計與多媒體',
  games: '遊戲',
  learning: '學習資源',
  other: '其他'
}

export const repositoryCategories = Object.keys(categoryLabels) as RepositoryCategory[]

export type RiskFlag = 'piracy' | 'leaked' | 'adult' | 'crypto' | 'serviceAbuse' | 'misuse' | 'starInflation' | 'newPublisherBinary' | 'noSource' | 'promo'

/** Warnings judged by Jev from the README in the same request as the ease label. */
export type ReadmeFlag = Extract<RiskFlag, 'noSource' | 'promo'>

export interface StarAudit {
  sampled: number
  suspicious: number
  /** Hollow accounts (≤4 repositories, ≤1 follower, empty profile) created ≤30 days before starring. */
  freshHollow: number
  /** Hollow accounts that also recently starred 3+ of the same day's Top 50. */
  sharedHollow: number
  maxPerMinute: number
  flagged: boolean
}

export type ExclusionReason = 'hollowAccounts' | 'starBurst' | 'coordinatedBatch'

export interface ExcludedRepository {
  id: number
  fullName: string
  stars: number
  stars24h: number | null
  /** Rank it would have held. */
  rank: number
  reason: ExclusionReason
  /** Stargazer sample; absent for a coordinated batch, which is removed before sampling. */
  audit?: StarAudit
  /** Other repositories in the same coordinated batch. */
  batchSize?: number
}

export interface HackerNewsExposure {
  points: number
  comments: number
  postedAt: string
  url: string
}

export const riskLabels: Record<RiskFlag, string> = {
  piracy: '盜版／破解',
  leaked: '洩漏內容',
  adult: '成人內容',
  crypto: '加密貨幣推廣',
  serviceAbuse: '繞過付費服務',
  misuse: '可被濫用',
  starInflation: '疑似刷星',
  newPublisherBinary: '新帳戶執行檔',
  noSource: '未見原始碼',
  promo: '推廣性質'
}

export const riskCautions: Record<RiskFlag, string> = {
  piracy: '可能涉及破解、盜版或繞過授權，使用可能違反軟件條款或法律。',
  leaked: '可能基於洩漏或未經授權公開的程式、檔案或模型，來源和合法性存疑。',
  adult: '可能涉及成人內容，不適合在工作場所或未成年人面前瀏覽。',
  crypto: '可能在推廣特定加密貨幣或代幣，留意投資和詐騙風險。',
  serviceAbuse: '可能透過共用帳號、逆向 API 等方式繞過付費服務，或會違反服務條款並導致封號。',
  misuse: '可能是惡意程式、攻擊工具或侵犯他人私隱的工具，只應在獲授權的情況下研究使用。',
  starInflation: '近期加星帳戶中有不少資料空白的新帳戶，可能有刷星。',
  newPublisherBinary: '發佈帳戶在項目建立前不久才註冊，而項目提供可直接下載執行的程式。這是惡意軟件常見的模式，下載前請核實來源。',
  noSource: '倉庫暫時只有說明、公告或下載檔，未見實際原始碼，可能仍在預熱階段，熱度未必反映可用程度。',
  promo: '內容主要用作推廣課程、付費產品、社群或推薦連結，本身的工具或資料價值有限。'
}
