// @vitest-environment node
import { describe, expect, it } from 'vitest'
import type { RankedRepository, RankingDocument } from '../domain/repository'
import {
  collectProjects, hongKongDateTime, llmsTxt, prerenderHome, projectPage, projectPath, relatedProjects, sitemap,
  type HistoryDay
} from './site-pages'
import { rankedRepository } from './test-repository'

function repo(id: number, rank: number, text?: string, fullName?: string): RankedRepository {
  const repository = { ...rankedRepository(id, `Tool ${id}`), rank }
  if (fullName) repository.fullName = fullName
  repository.research = { ...repository.research, ...(text ? { introduction: { text, writtenAt: '', source: 'deepseek' as const } } : {}) }
  return repository
}

function document(repositories: RankedRepository[], dataDate = '2026-12-30'): RankingDocument {
  return {
    schemaVersion: 1,
    generatedAt: `${dataDate}T08:01:00.000Z`,
    dataDate,
    status: 'live',
    source: 'github-live',
    methodologyVersion: '1.3.3',
    stats: { candidateCount: 800, rankedCount: repositories.length, historyDays: 100 },
    trend: { text: '今日趨勢文字，無需緩存', writtenAt: '', source: 'deepseek' },
    repositories
  }
}

const day = (date: string, repositories: RankedRepository[]): HistoryDay =>
  ({ date, generatedAt: `${date}T08:01:00.000Z`, repositories })

const farmedAudit = { sampled: 100, suspicious: 97, freshHollow: 66, sharedHollow: 95, maxPerMinute: 3, flagged: true }

describe('projectPath', () => {
  it('uses a lowercase path per repository', () => {
    expect(projectPath('Owner/My.Repo')).toBe('repo/owner/my.repo/')
  })
})

describe('hongKongDateTime', () => {
  it('formats in Hong Kong time with spaced Chinese dates', () => {
    expect(hongKongDateTime('2026-12-30T00:01:00.000Z')).toBe('2026 年 12 月 30 日 08:01')
  })
})

describe('collectProjects', () => {
  it('keeps charted projects with an introduction, with their chart record, and drops farmed ones', () => {
    const farmed = repo(3, 5, '刷星項目介紹')
    farmed.research.starAudit = farmedAudit
    const history = [
      day('2026-12-28', [repo(1, 8), repo(2, 4, '舊介紹'), farmed]),
      day('2026-12-29', [repo(1, 3, '第一個項目的介紹'), repo(2, 9)])
    ]
    const today = document([repo(1, 5), repo(4, 1)])

    const projects = collectProjects(history, today)

    expect(projects.map(({ repository }) => repository.id)).toEqual([1, 2])
    expect(projects[0]).toMatchObject({ introduction: '第一個項目的介紹', firstSeen: '2026-12-28', lastSeen: '2026-12-30', days: 3, bestRank: 3 })
    expect(projects[1]).toMatchObject({ introduction: '舊介紹', lastSeen: '2026-12-29', days: 2, bestRank: 4 })
  })
})

describe('prerenderHome', () => {
  const html = '<html><head>\n<meta name="description" content="old" />\n<meta property="og:description" content="old" />\n<meta name="twitter:card" content="summary" />\n</head><body><div id="root"></div></body></html>'
  const today = document([repo(1, 1, '第一名的中文介紹', 'owner/first'), repo(2, 2, undefined, 'owner/second'), repo(3, 3, undefined, 'evil/</script>')])

  it('writes the chart, dated facts and structured data into the page', () => {
    const page = prerenderHome(html, today, new Set([1]), 'og/2026-12-30.png')

    expect(page).toContain('<div id="root"><div class="static-snapshot">')
    expect(page).toContain('<a href="./repo/owner/first/">owner/first</a>')
    expect(page).toContain('href="https://github.com/owner/repo2"')
    expect(page).toContain('截至 2026 年 12 月 30 日 16:01（香港時間），星勢 StarMomentum 今日 Top 50 第 1 名是 owner/first')
    expect(page).toContain('今日趨勢文字，毋須快取')
    expect(page).toContain('<link rel="canonical" href="https://0xkckc.github.io/star-momentum/" />')
    expect(page).toContain('<meta property="og:image" content="https://0xkckc.github.io/star-momentum/og/2026-12-30.png" />')
    expect(page).toContain('<meta name="twitter:card" content="summary_large_image" />')
    expect(page).not.toContain('content="old"')

    const data = JSON.parse(page.match(/<script type="application\/ld\+json">(.*?)<\/script>/)![1])
    expect(data['@graph'][1].itemListElement[0]).toEqual({
      '@type': 'ListItem', position: 1, name: 'owner/first', url: 'https://0xkckc.github.io/star-momentum/repo/owner/first/'
    })
    expect(page.match(/<\/script>/g)!.length).toBe(1)
  })
})

describe('projectPage', () => {
  it('describes the project with its facts, risks and structured data', () => {
    const repository = repo(1, 2, '<b>介紹</b>', 'owner/first')
    repository.research.risks = ['misuse']
    const page = projectPage({ repository, introduction: '<b>介紹</b>', firstSeen: '2026-12-20', lastSeen: '2026-12-30', lastGeneratedAt: '2026-12-30T08:01:00.000Z', days: 5, bestRank: 2 }, null)

    expect(page).toContain('<title>owner/first 是甚麼？中文介紹｜星勢 StarMomentum</title>')
    expect(page).toContain('<link rel="canonical" href="https://0xkckc.github.io/star-momentum/repo/owner/first/" />')
    expect(page).toContain('&lt;b&gt;介紹&lt;/b&gt;')
    expect(page).not.toContain('<b>介紹</b>')
    expect(page).toContain('owner/first 於 2026 年 12 月 20 日首次進入星勢 Top 50，累計上榜 5 日，最高排名第 2 名。')
    expect(page).toContain('可被濫用：')
    expect(page).toContain('href="../../../about/"')
    const data = JSON.parse(page.match(/<script type="application\/ld\+json">(.*?)<\/script>/)![1])
    expect(data['@graph'][0]).toMatchObject({ '@type': 'SoftwareSourceCode', codeRepository: 'https://github.com/owner/repo1' })
  })
})

describe('relatedProjects', () => {
  it('recommends unflagged projects of the same kind on the chart today, main category first', () => {
    const project = (id: number, rank: number, categories: RankedRepository['categories'], risky = false) => {
      const repository = { ...repo(id, rank, '介紹'), categories }
      if (risky) repository.research.risks = ['misuse']
      return repository
    }
    const gone = project(9, 1, ['ai'])
    const today = document([
      project(1, 1, ['games']), project(2, 2, ['devtools', 'ai']), project(3, 3, ['ai'], true), project(4, 4, ['ai']), project(5, 5, ['ai', 'web'])
    ])
    const projects = collectProjects([day('2026-12-20', [gone])], today)
    const ids = (id: number) => relatedProjects(projects.find(({ repository }) => repository.id === id)!, projects, today.dataDate)
      .map(({ repository }) => repository.id)

    expect(ids(9)).toEqual([4, 5, 2])
    expect(ids(4)).toEqual([5, 2])
    expect(ids(1)).toEqual([])
    const record = projects.find(({ repository }) => repository.id === 9)!
    expect(projectPage(record, null, relatedProjects(record, projects, today.dataDate)))
      .toContain('<a href="../../../repo/owner/repo4/">owner/repo4</a>（今日第 4 名）：介紹')
  })
})

describe('sitemap and llms.txt', () => {
  it('list the home, about and project pages', () => {
    const repository = repo(1, 1, '介紹', 'owner/first')
    const today = document([repository])
    const projects = collectProjects([], today)

    const map = sitemap(today, projects)
    expect(map).toContain('<loc>https://0xkckc.github.io/star-momentum/about/</loc>')
    expect(map).toContain('<loc>https://0xkckc.github.io/star-momentum/repo/owner/first/</loc>')

    const text = llmsTxt(today, new Set([1]))
    expect(text).toContain('# 星勢 StarMomentum')
    expect(text).toContain('1. [owner/first](https://0xkckc.github.io/star-momentum/repo/owner/first/)：介紹')
    expect(text).toContain('截至 2026 年 12 月 30 日 16:01（香港時間）')
  })
})
