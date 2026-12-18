import { readFile, readdir } from 'node:fs/promises'
import { join } from 'node:path'
import { categoryLabels, easeLabels, riskLabels, type RankedRepository, type RankingDocument } from '../domain/repository'
import { polishChinese } from '../domain/zh-style'
import { farmedIds } from './star-exclusion'

// Atom feed of repositories entering the chart for the first time, so a feed reader can follow
// the ranking without opening the site. One entry per repository, newest day first.

const SITE_URL = (process.env.SITE_URL || 'https://0xkckc.github.io/star-momentum/').replace(/\/*$/, '/')
const FEED_DAYS = 7
const MAX_ENTRIES = 60

interface FeedDay {
  date: string
  generatedAt: string
  repositories: RankedRepository[]
}

const CATEGORY_SCHEME = `${SITE_URL}#category`
const EASE_SCHEME = `${SITE_URL}#ease`
const RISK_SCHEME = `${SITE_URL}#risk`

/** Atom categories, so feed readers can filter or mute by field, ease of use or risk. */
export function feedCategories(repository: RankedRepository): string[] {
  const category = (scheme: string, term: string, label: string) =>
    `    <category scheme="${escapeXml(scheme)}" term="${escapeXml(term)}" label="${escapeXml(label)}" />`
  return [
    ...repository.categories.map((item) => category(CATEGORY_SCHEME, item, categoryLabels[item])),
    ...(repository.research.ease ? [category(EASE_SCHEME, repository.research.ease.level, easeLabels[repository.research.ease.level])] : []),
    ...(repository.research.risks ?? []).map((risk) => category(RISK_SCHEME, risk, riskLabels[risk]))
  ]
}

function escapeXml(value: string): string {
  return value
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
}

export async function loadFeedDays(root: string, beforeDate: string): Promise<FeedDay[]> {
  const directory = join(root, 'public', 'data', 'history')
  let names: string[]
  try {
    names = await readdir(directory)
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === 'ENOENT') return []
    throw error
  }
  const recent = names
    .filter((name) => /^\d{4}-\d{2}-\d{2}\.json$/.test(name) && name.slice(0, 10) < beforeDate)
    .sort()
    .slice(-(FEED_DAYS - 1))
  return Promise.all(recent.map(async (name) => {
    const document = JSON.parse(await readFile(join(directory, name), 'utf8')) as RankingDocument
    return { date: name.slice(0, 10), generatedAt: document.generatedAt, repositories: document.repositories }
  }))
}

export function buildFeed(document: RankingDocument, earlierDays: FeedDay[]): string {
  const days = [
    { date: document.dataDate, generatedAt: document.generatedAt, repositories: document.repositories },
    ...[...earlierDays].sort((left, right) => right.date.localeCompare(left.date))
  ]
  // Includes repositories charted before farmed-star removal existed.
  const farmed = farmedIds(days)
  const seen = new Set<number>()
  const entries: string[] = []
  for (const day of days) {
    for (const repository of day.repositories) {
      // First charted on this day; the id check keeps a repository from appearing twice.
      if (repository.research.chart?.firstSeen !== day.date || seen.has(repository.id)) continue
      seen.add(repository.id)
      if (farmed.has(repository.id)) continue
      if (entries.length >= MAX_ENTRIES) continue
      const growth = repository.signals.stars24h === null ? '' : `，24 小時 +${repository.signals.stars24h} stars`
      const introduction = repository.research.introduction?.text
      const text = introduction ? polishChinese(introduction) : repository.description || repository.research.summary
      const risks = repository.research.risks?.length
        ? `⚠ ${repository.research.risks.map((risk) => riskLabels[risk]).join('、')}。`
        : ''
      entries.push([
        '  <entry>',
        `    <id>tag:star-momentum,${day.date}:${repository.id}</id>`,
        `    <title>${escapeXml(`${repository.fullName} 新上榜（第 ${repository.rank} 名）`)}</title>`,
        `    <link href="${escapeXml(repository.url)}" />`,
        `    <updated>${escapeXml(day.generatedAt)}</updated>`,
        ...feedCategories(repository),
        `    <summary>${escapeXml(`${risks}${text}（${repository.stars} stars${growth}）`)}</summary>`,
        '  </entry>'
      ].join('\n'))
    }
  }

  return [
    '<?xml version="1.0" encoding="utf-8"?>',
    '<feed xmlns="http://www.w3.org/2005/Atom" xml:lang="zh-Hant-HK">',
    '  <id>tag:star-momentum,2026:new-entries</id>',
    '  <title>星勢 StarMomentum：新上榜項目</title>',
    '  <subtitle>每日首次進入 Top 50 的 GitHub 開源項目</subtitle>',
    `  <link href="${SITE_URL}" />`,
    `  <link rel="self" href="${SITE_URL}data/feed.xml" />`,
    `  <updated>${escapeXml(document.generatedAt)}</updated>`,
    '  <author><name>星勢 StarMomentum</name></author>',
    ...entries,
    '</feed>',
    ''
  ].join('\n')
}
