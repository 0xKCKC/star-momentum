// @vitest-environment node
import { describe, expect, it } from 'vitest'
import type { RankedRepository, RankingDocument } from '../domain/repository'
import { buildFeed } from './feed'
import { rankedRepository } from './test-repository'

function charted(id: number, firstSeen: string, description = 'A tool'): RankedRepository {
  const repository = rankedRepository(id, description, ['ai'])
  repository.research.chart = { firstSeen, days: 1, streak: 1, bestRank: id }
  return repository
}

function document(repositories: RankedRepository[]): RankingDocument {
  return {
    schemaVersion: 1,
    generatedAt: '2026-12-14T00:01:00.000Z',
    dataDate: '2026-12-14',
    status: 'live',
    source: 'github-live',
    methodologyVersion: '1.2.0',
    stats: { candidateCount: 3, rankedCount: repositories.length, historyDays: 100 },
    repositories
  }
}

describe('buildFeed', () => {
  it('lists repositories on the day they first charted, newest first, once each', () => {
    const today = [charted(1, '2026-12-14', 'Fast <b> & safe'), charted(2, '2026-12-01')]
    today[0].research.introduction = { text: '中文介紹，無需緩存', writtenAt: '', source: 'deepseek' }
    today[0].research.ease = { level: 'ready', judgedAt: '' }
    const earlier = [
      { date: '2026-12-12', generatedAt: '2026-12-12T16:00:00.000Z', repositories: [charted(3, '2026-12-12')] },
      { date: '2026-12-13', generatedAt: '2026-12-13T16:00:00.000Z', repositories: [charted(4, '2026-12-13'), charted(3, '2026-12-12')] }
    ]

    const feed = buildFeed(document(today), earlier)

    expect([...feed.matchAll(/<id>tag:star-momentum,([\d-]+):(\d+)<\/id>/g)].map((match) => `${match[1]}:${match[2]}`))
      .toEqual(['2026-12-14:1', '2026-12-13:4', '2026-12-12:3'])
    expect(feed).toContain('<title>owner/repo1 新上榜（第 1 名）</title>')
    expect(feed).toContain('<summary>中文介紹，毋須快取（100 stars，24 小時 +10 stars）</summary>')
    expect(feed).toContain('<category scheme="https://0xkckc.github.io/star-momentum/#category" term="ai" label="AI" />')
    expect(feed).toContain('<category scheme="https://0xkckc.github.io/star-momentum/#ease" term="ready" label="下載即用" />')
    expect(feed).toContain('<updated>2026-12-13T16:00:00.000Z</updated>')
  })

  it('leaves out repositories with farmed stars and states other risks first', () => {
    const farmed = charted(1, '2026-12-14')
    farmed.research.starAudit = { sampled: 100, suspicious: 97, freshHollow: 66, sharedHollow: 95, maxPerMinute: 3, flagged: true }
    const risky = charted(2, '2026-12-14')
    risky.research.risks = ['misuse']

    const feed = buildFeed(document([farmed, risky]), [])

    expect(feed).not.toContain('owner/repo1 ')
    expect(feed).toContain('<summary>⚠ 可被濫用。A tool（')
    expect(feed).toContain('term="misuse" label="可被濫用"')
  })

  it('escapes markup from repository descriptions', () => {
    const feed = buildFeed(document([charted(1, '2026-12-14', 'Fast <b> & "safe"')]), [])

    expect(feed).toContain('Fast &lt;b&gt; &amp; &quot;safe&quot;')
    expect(feed).not.toContain('<b>')
  })
})
