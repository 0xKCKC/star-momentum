import {
  categoryLabels, easeLabels, riskCautions, riskLabels,
  type RankedRepository, type RankingDocument
} from '../domain/repository'
import { projectPath } from '../domain/paths'
import { polishChinese } from '../domain/zh-style'

export { projectPath }
import { farmedIds } from './star-exclusion'

// Static pages written after the site build, for search engines and AI crawlers that do not run
// JavaScript: a snapshot of today's chart inside the app's index.html, one page per charted
// project that has a Chinese introduction, an about page, sitemap.xml and llms.txt. The app
// replaces the snapshot when it starts, so visitors see the same site as before.

export const SITE_URL = (process.env.SITE_URL || 'https://0xkckc.github.io/star-momentum/').replace(/\/*$/, '/')
export const SITE_NAME = '星勢 StarMomentum'
export const OG_IMAGE_WIDTH = 1200
export const OG_IMAGE_HEIGHT = 630

export interface HistoryDay {
  date: string
  generatedAt: string
  repositories: RankedRepository[]
  excluded?: Array<{ id: number }>
}

export interface ProjectRecord {
  repository: RankedRepository
  introduction: string
  firstSeen: string
  lastSeen: string
  lastGeneratedAt: string
  days: number
  bestRank: number
}

export function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
}

/** JSON for a <script type="application/ld+json"> block; "<" is escaped so text cannot end the block. */
export function jsonLd(value: unknown): string {
  return `<script type="application/ld+json">${JSON.stringify(value).replace(/</g, '\\u003c')}</script>`
}


export function hongKongDateTime(iso: string): string {
  const parts = Object.fromEntries(new Intl.DateTimeFormat('en-GB', {
    timeZone: 'Asia/Hong_Kong', year: 'numeric', month: 'numeric', day: 'numeric',
    hour: '2-digit', minute: '2-digit', hourCycle: 'h23'
  }).formatToParts(new Date(iso)).map(({ type, value }) => [type, value]))
  return `${parts.year} 年 ${parts.month} 月 ${parts.day} 日 ${parts.hour}:${parts.minute}`
}

export function hongKongDate(date: string): string {
  const [year, month, day] = date.split('-').map(Number)
  return `${year} 年 ${month} 月 ${day} 日`
}

function intro(repository: RankedRepository): string | null {
  const text = repository.research.introduction?.text
  return text ? polishChinese(text) : null
}

function shortText(text: string, max: number): string {
  return text.length <= max ? text : `${text.slice(0, max - 1)}…`
}

/**
 * Every project that has been on the chart with a Chinese introduction, newest record first.
 * Projects removed for farmed stars get no page; today's chart has already been screened.
 */
export function collectProjects(days: HistoryDay[], today: RankingDocument): ProjectRecord[] {
  const ordered = [...days.filter(({ date }) => date !== today.dataDate), {
    date: today.dataDate, generatedAt: today.generatedAt, repositories: today.repositories, excluded: today.excluded
  }].sort((left, right) => left.date.localeCompare(right.date))
  const farmed = farmedIds(ordered)
  const current = new Set(today.repositories.map(({ id }) => id))
  const records = new Map<number, ProjectRecord>()
  for (const day of ordered) {
    for (const repository of day.repositories) {
      const earlier = records.get(repository.id)
      const text = intro(repository)
      records.set(repository.id, {
        repository,
        introduction: text ?? earlier?.introduction ?? '',
        firstSeen: earlier?.firstSeen ?? day.date,
        lastSeen: day.date,
        lastGeneratedAt: day.generatedAt,
        days: (earlier?.days ?? 0) + 1,
        bestRank: Math.min(earlier?.bestRank ?? Infinity, repository.rank)
      })
    }
  }
  return [...records.values()]
    .filter((record) => record.introduction && (current.has(record.repository.id) || !farmed.has(record.repository.id)))
    .sort((left, right) => right.lastSeen.localeCompare(left.lastSeen) || left.bestRank - right.bestRank)
}

/**
 * Projects on today's chart to read next: same main category first, then any shared one, best
 * rank first. Projects with a risk warning are not recommended.
 */
export function relatedProjects(record: ProjectRecord, projects: ProjectRecord[], today: string, limit = 5): ProjectRecord[] {
  const own = new Set<string>(record.repository.categories.filter((category) => category !== 'other'))
  const main = record.repository.categories[0]
  return projects
    .filter(({ repository, lastSeen }) => lastSeen === today && repository.id !== record.repository.id &&
      !repository.research.risks?.length && repository.categories.some((category) => own.has(category)))
    .sort((left, right) =>
      Number(right.repository.categories[0] === main) - Number(left.repository.categories[0] === main) ||
      left.repository.rank - right.repository.rank)
    .slice(0, limit)
}

function labels(repository: RankedRepository): string {
  return [
    repository.categories.map((category) => categoryLabels[category]).join('、'),
    repository.research.ease ? easeLabels[repository.research.ease.level] : '',
    repository.signals.stars24h === null ? '' : `24 小時 +${repository.signals.stars24h} stars`,
    ...(repository.research.risks ?? []).map((risk) => `⚠ ${riskLabels[risk]}`)
  ].filter(Boolean).join('；')
}

export function leadSentence(document: RankingDocument): string {
  const top = document.repositories.slice(0, 3).map(({ fullName }) => fullName)
  const names = top.map((name, index) => `第 ${index + 1} 名是 ${name}`).join('，')
  return `截至 ${hongKongDateTime(document.generatedAt)}（香港時間），星勢 StarMomentum 今日 Top 50 ${names}。` +
    '排名根據 star 增長速度、近七日持續動能、項目規模和開發活動計算，每日更新三次。'
}

/** Static markup placed inside the app's root element until the app starts. */
export function homeSnapshot(document: RankingDocument, pages: Set<number>): string {
  const items = document.repositories.map((repository) => {
    const href = pages.has(repository.id) ? `./${projectPath(repository.fullName)}` : repository.url
    const text = intro(repository) || repository.description || ''
    return `<li><a href="${escapeHtml(href)}">${escapeHtml(repository.fullName)}</a>` +
      `<small>${escapeHtml(labels(repository))}</small>${text ? `<p>${escapeHtml(text)}</p>` : ''}</li>`
  }).join('')
  return [
    '<div class="static-snapshot">',
    `<p class="static-brand"><a href="./">${SITE_NAME}</a></p>`,
    '<h1>今日上升最快的 GitHub 開源項目</h1>',
    `<p>${escapeHtml(leadSentence(document))}</p>`,
    document.trend ? `<h2>今日趨勢</h2><p>${escapeHtml(polishChinese(document.trend.text))}</p>` : '',
    `<h2>今日 Top ${document.repositories.length}</h2>`,
    `<ol>${items}</ol>`,
    '<p><a href="./about/">關於星勢與排名方法</a> · <a href="./data/feed.xml">Atom 訂閱</a> · <a href="./llms.txt">llms.txt</a></p>',
    '</div>'
  ].join('')
}

export function homeStructuredData(document: RankingDocument, pages: Set<number>): unknown {
  return {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'WebSite',
        '@id': `${SITE_URL}#website`,
        url: SITE_URL,
        name: SITE_NAME,
        inLanguage: 'zh-Hant-HK',
        description: '每日三次排名 GitHub 上升中的開源項目，附香港繁體中文介紹。'
      },
      {
        '@type': 'ItemList',
        name: `${SITE_NAME} 今日 Top ${document.repositories.length}`,
        dateModified: document.generatedAt,
        itemListOrder: 'https://schema.org/ItemListOrderAscending',
        numberOfItems: document.repositories.length,
        itemListElement: document.repositories.map((repository) => ({
          '@type': 'ListItem',
          position: repository.rank,
          name: repository.fullName,
          url: pages.has(repository.id) ? `${SITE_URL}${projectPath(repository.fullName)}` : repository.url
        }))
      }
    ]
  }
}

export function homeDescription(document: RankingDocument): string {
  const top = document.repositories.slice(0, 3).map(({ fullName }) => fullName.split('/')[1]).join('、')
  return `${hongKongDate(document.dataDate)}今日上升最快的 GitHub 開源項目：${top} 等。` +
    '星勢每日三次以可解釋數據排名，附中文介紹。'
}

/** Rewrites the built index.html: dated description, canonical, social image, structured data, snapshot. */
export function prerenderHome(html: string, document: RankingDocument, pages: Set<number>, ogImage: string | null): string {
  const description = escapeHtml(homeDescription(document))
  const head = [
    `<link rel="canonical" href="${SITE_URL}" />`,
    `<meta property="og:url" content="${SITE_URL}" />`,
    ...(ogImage ? [
      `<meta property="og:image" content="${SITE_URL}${ogImage}" />`,
      `<meta property="og:image:width" content="${OG_IMAGE_WIDTH}" />`,
      `<meta property="og:image:height" content="${OG_IMAGE_HEIGHT}" />`,
      `<meta property="og:image:alt" content="${escapeHtml(`${SITE_NAME} 今日 Top 5`)}" />`
    ] : []),
    `<meta property="article:modified_time" content="${document.generatedAt}" />`,
    '<link rel="alternate" type="text/plain" title="llms.txt" href="./llms.txt" />',
    jsonLd(homeStructuredData(document, pages)),
    `<style>${SNAPSHOT_CSS}</style>`
  ].join('\n    ')
  return html
    .replace(/<meta name="description" content="[^"]*" \/>/, `<meta name="description" content="${description}" />`)
    .replace(/<meta property="og:description" content="[^"]*" \/>/, `<meta property="og:description" content="${description}" />`)
    .replace('<meta name="twitter:card" content="summary" />', `<meta name="twitter:card" content="${ogImage ? 'summary_large_image' : 'summary'}" />`)
    .replace('</head>', `    ${head}\n  </head>`)
    .replace('<div id="root"></div>', `<div id="root">${homeSnapshot(document, pages)}</div>`)
}

const SNAPSHOT_CSS = '.static-snapshot{max-width:860px;margin:0 auto;padding:24px 16px;font-family:-apple-system,BlinkMacSystemFont,"Segoe UI",sans-serif;line-height:1.6}' +
  '.static-snapshot ol{padding-left:1.4em}.static-snapshot li{margin:0 0 14px}.static-snapshot small{display:block;opacity:.7}' +
  '.static-snapshot p{margin:4px 0}'

const PAGE_CSS = `:root{color-scheme:light dark;--bg:#f6f8fa;--surface:#fff;--text:#1f2328;--muted:#59636e;--border:#d0d7de;--accent:#1f883d;--warn:#9a6700;--warn-bg:#fff8c5}
@media (prefers-color-scheme:dark){:root{--bg:#0d1117;--surface:#161b22;--text:#e6edf3;--muted:#9198a1;--border:#30363d;--accent:#3fb950;--warn:#d29922;--warn-bg:#2d2208}}
*{box-sizing:border-box}body{margin:0;background:var(--bg);color:var(--text);font-family:-apple-system,BlinkMacSystemFont,"Segoe UI Variable","Segoe UI",sans-serif;line-height:1.7}
main{max-width:760px;margin:0 auto;padding:24px 16px 64px}a{color:var(--accent)}nav{font-size:.9rem;margin-bottom:24px}
h1{font-size:clamp(1.6rem,5vw,2.2rem);line-height:1.2;margin:0 0 12px;overflow-wrap:anywhere}h2{font-size:1.1rem;margin:32px 0 8px}
.lead{font-size:1.05rem}.card{background:var(--surface);border:1px solid var(--border);border-radius:8px;padding:16px;margin:16px 0}
dl{display:grid;grid-template-columns:max-content 1fr;gap:6px 16px;margin:0}dt{color:var(--muted)}dd{margin:0;overflow-wrap:anywhere}
.warn{background:var(--warn-bg);border-color:var(--warn);color:var(--text)}.warn strong{color:var(--warn)}
.button{display:inline-block;margin-top:8px;padding:8px 14px;border-radius:8px;background:var(--accent);color:#fff;text-decoration:none;font-weight:600}
footer{margin-top:40px;color:var(--muted);font-size:.85rem}
@media (prefers-color-scheme:dark){.button{color:#0d1117}}`

function pageShell(options: {
  path: string
  title: string
  description: string
  body: string
  structuredData: unknown
  ogImage: string | null
  modified?: string
}): string {
  const depth = options.path.split('/').filter(Boolean).length
  const root = depth === 0 ? './' : '../'.repeat(depth)
  const url = `${SITE_URL}${options.path}`
  return `<!doctype html>
<html lang="zh-Hant-HK">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <title>${escapeHtml(options.title)}</title>
    <meta name="description" content="${escapeHtml(options.description)}" />
    <link rel="canonical" href="${url}" />
    <link rel="icon" type="image/svg+xml" href="${root}favicon.svg" />
    <meta property="og:type" content="article" />
    <meta property="og:site_name" content="${SITE_NAME}" />
    <meta property="og:locale" content="zh_HK" />
    <meta property="og:title" content="${escapeHtml(options.title)}" />
    <meta property="og:description" content="${escapeHtml(options.description)}" />
    <meta property="og:url" content="${url}" />
${options.ogImage ? `    <meta property="og:image" content="${SITE_URL}${options.ogImage}" />
    <meta property="og:image:width" content="${OG_IMAGE_WIDTH}" />
    <meta property="og:image:height" content="${OG_IMAGE_HEIGHT}" />
    <meta name="twitter:card" content="summary_large_image" />
` : '    <meta name="twitter:card" content="summary" />\n'}${options.modified ? `    <meta property="article:modified_time" content="${options.modified}" />\n` : ''}    ${jsonLd(options.structuredData)}
    <style>${PAGE_CSS}</style>
  </head>
  <body>
    <main>
      <nav><a href="${root}">${SITE_NAME}</a> › <a href="${root}about/">關於</a></nav>
${options.body}
      <footer>星勢只使用 GitHub 公開資料，與 GitHub 並無關聯。上榜代表正在受關注，不代表安全或品質有保證。</footer>
    </main>
  </body>
</html>
`
}

export function projectPage(record: ProjectRecord, ogImage: string | null, related: ProjectRecord[] = []): string {
  const { repository } = record
  const path = projectPath(repository.fullName)
  const risks = repository.research.risks ?? []
  const facts: Array<[string, string]> = [
    ['原文簡介', repository.description || '（未提供）'],
    ['主要語言', repository.language ?? '未標示'],
    ['授權', repository.license ?? '未標示'],
    ['Stars／Forks', `${repository.stars.toLocaleString('en-US')}／${repository.forks.toLocaleString('en-US')}（${hongKongDate(record.lastSeen)}）`],
    ['分類', repository.categories.map((category) => categoryLabels[category]).join('、')],
    ...(repository.research.ease ? [['上手難度', easeLabels[repository.research.ease.level]] as [string, string]] : []),
    ['首次上榜', hongKongDate(record.firstSeen)],
    ['上榜日數', `${record.days} 日`],
    ['最高名次', `第 ${record.bestRank} 名`],
    ['最近上榜', hongKongDate(record.lastSeen)]
  ]
  const chartSentence = `${repository.fullName} 於 ${hongKongDate(record.firstSeen)}首次進入星勢 Top 50，` +
    `累計上榜 ${record.days} 日，最高排名第 ${record.bestRank} 名。`
  const body = [
    `      <h1>${escapeHtml(repository.fullName)}</h1>`,
    `      <p class="lead">${escapeHtml(record.introduction)}</p>`,
    `      <p>${escapeHtml(chartSentence)}</p>`,
    risks.length ? `      <div class="card warn"><strong>採用前注意</strong><ul>${risks.map((risk) =>
      `<li>${escapeHtml(riskLabels[risk])}：${escapeHtml(riskCautions[risk])}</li>`).join('')}</ul></div>` : '',
    `      <div class="card"><dl>${facts.map(([term, value]) => `<dt>${escapeHtml(term)}</dt><dd>${escapeHtml(value)}</dd>`).join('')}</dl></div>`,
    `      <a class="button" href="${escapeHtml(repository.url)}" rel="noopener">在 GitHub 查看 ${escapeHtml(repository.fullName)}</a>`,
    related.length ? `      <h2>今日同類上升項目</h2>\n      <ul>${related.map(({ repository: other, introduction }) =>
      `<li><a href="../../../${projectPath(other.fullName)}">${escapeHtml(other.fullName)}</a>（今日第 ${other.rank} 名）：` +
      `${escapeHtml(shortText(introduction, 70))}</li>`).join('')}</ul>` : '',
    '      <p><a href="../../../">看今日完整排行</a> · <a href="../../../about/">排名方法</a></p>'
  ].filter(Boolean).join('\n')
  return pageShell({
    path,
    title: `${repository.fullName} 是甚麼？中文介紹｜${SITE_NAME}`,
    description: shortText(record.introduction, 150),
    body,
    ogImage,
    modified: record.lastGeneratedAt,
    structuredData: {
      '@context': 'https://schema.org',
      '@graph': [
        {
          '@type': 'SoftwareSourceCode',
          name: repository.name,
          alternateName: repository.fullName,
          codeRepository: repository.url,
          description: record.introduction,
          inLanguage: 'zh-Hant-HK',
          ...(repository.language ? { programmingLanguage: repository.language } : {}),
          ...(repository.license ? { license: repository.license } : {}),
          author: { '@type': 'Person', name: repository.owner, url: `https://github.com/${repository.owner}` }
        },
        {
          '@type': 'BreadcrumbList',
          itemListElement: [
            { '@type': 'ListItem', position: 1, name: SITE_NAME, item: SITE_URL },
            { '@type': 'ListItem', position: 2, name: repository.fullName, item: `${SITE_URL}${path}` }
          ]
        }
      ]
    }
  })
}

export function aboutPage(document: RankingDocument, ogImage: string | null): string {
  const body = `      <h1>關於星勢 StarMomentum</h1>
      <p class="lead">星勢每日三次（香港時間 08:00、16:00、24:00）整理 GitHub 上正在冒起的開源項目，排出 Top 50，並為每個項目附上香港繁體中文介紹。最近一次更新：${escapeHtml(hongKongDateTime(document.generatedAt))}（香港時間）。</p>
      <h2>資料來源</h2>
      <ul>
        <li>GitHub 公開 API：每次搜尋約八百個候選項目的 stars、forks、更新時間和 README。</li>
        <li>GitHub Trending 公開頁面：補充搜尋漏掉的爆升項目。</li>
        <li>Hacker News（Algolia API）：過去 14 日的討論熱度，只作參考。</li>
      </ul>
      <h2>排名方法</h2>
      <p>100 分由以下訊號組成：star 動能 26.25 分、近七日持續動能 25 分、按項目規模校正的相對增長 15 分、最近更新 11.25 分、增長加速度 7.5 分、fork 動能 7.5 分、項目新鮮度 7.5 分。增長以兩份快照的實際相隔時間換算成每日速度。中文介紹、分類和標籤不影響分數。</p>
      <p>以過去數月的每日快照回測，這套方法預測未來三日增長的 Spearman 相關係數約 0.86，Top 50 命中率約 65%，比單純按當日 star 增長排名更準確，也更早發現仍在冒起的中小型項目。</p>
      <h2>AI 的角色</h2>
      <ul>
        <li>中文介紹和今日趨勢：由 DeepSeek 閱讀 README 後整理，統一用香港書面語。</li>
        <li>分類、上手難度和風險提示：由 TypeSafe 的 Jev 模型判斷，只在固定選項中選擇。</li>
        <li>AI 只用於說明文字和提示，不參與計分。</li>
      </ul>
      <h2>防止刷星</h2>
      <p>每次更新抽查上榜項目最近的加星帳戶。大量空白新帳戶加星、同一分鐘湧入大批 stars，或多個項目明顯成批刷星，證據充分的會移出榜單；證據較弱的會標示「疑似刷星」。</p>
      <h2>開放資料</h2>
      <ul>
        <li><a href="../data/current.json">今日排行 JSON</a></li>
        <li><a href="../data/feed.xml">新上榜 Atom 訂閱</a></li>
        <li><a href="../llms.txt">llms.txt</a>（給 AI 讀的純文字摘要）</li>
        <li><a href="https://github.com/0xKCKC/star-momentum" rel="noopener">原始碼與完整方法說明</a></li>
      </ul>`
  return pageShell({
    path: 'about/',
    title: `關於星勢與排名方法｜${SITE_NAME}`,
    description: '星勢 StarMomentum 如何每日三次排名 GitHub 上升中的開源項目：資料來源、計分方法、回測結果、AI 的角色和防止刷星。',
    body,
    ogImage,
    modified: document.generatedAt,
    structuredData: {
      '@context': 'https://schema.org',
      '@type': 'AboutPage',
      name: `關於${SITE_NAME}`,
      url: `${SITE_URL}about/`,
      inLanguage: 'zh-Hant-HK',
      isPartOf: { '@id': `${SITE_URL}#website` },
      dateModified: document.generatedAt
    }
  })
}

export function sitemap(document: RankingDocument, projects: ProjectRecord[]): string {
  const url = (path: string, modified: string) =>
    `  <url><loc>${escapeHtml(`${SITE_URL}${path}`)}</loc><lastmod>${modified}</lastmod></url>`
  return [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">',
    url('', document.generatedAt),
    url('about/', document.generatedAt),
    ...projects.map((record) => url(projectPath(record.repository.fullName), record.lastGeneratedAt)),
    '</urlset>',
    ''
  ].join('\n')
}

export function llmsTxt(document: RankingDocument, pages: Set<number>): string {
  const lines = document.repositories.map((repository) => {
    const href = pages.has(repository.id) ? `${SITE_URL}${projectPath(repository.fullName)}` : repository.url
    const text = intro(repository) || repository.description || ''
    return `${repository.rank}. [${repository.fullName}](${href})：${text}（${labels(repository)}）`
  })
  return [
    `# ${SITE_NAME}`,
    '',
    '> 每日三次（香港時間 08:00、16:00、24:00）排名 GitHub 上升中的開源項目，附香港繁體中文介紹。排名根據 star 增長速度、近七日持續動能、項目規模和開發活動計算；AI 只用於介紹和提示，不參與計分。',
    '',
    leadSentence(document),
    '',
    ...(document.trend ? ['## 今日趨勢', '', polishChinese(document.trend.text), ''] : []),
    `## 今日 Top ${document.repositories.length}`,
    '',
    ...lines,
    '',
    '## 參考',
    '',
    `- [關於星勢與排名方法](${SITE_URL}about/)`,
    `- [今日排行 JSON](${SITE_URL}data/current.json)`,
    `- [新上榜 Atom 訂閱](${SITE_URL}data/feed.xml)`,
    '- [原始碼與完整方法說明](https://github.com/0xKCKC/star-momentum)',
    ''
  ].join('\n')
}
