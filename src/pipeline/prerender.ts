import { mkdir, readFile, readdir, writeFile } from 'node:fs/promises'
import { dirname, join, resolve } from 'node:path'
import type { RankingDocument } from '../domain/repository'
import { ogImageSvg, renderOgImage } from './og-image'
import {
  aboutPage, collectProjects, llmsTxt, prerenderHome, projectPage, projectPath, relatedProjects, sitemap,
  type HistoryDay
} from './site-pages'

// Runs after `vite build`: writes the static pages that search engines and AI crawlers read
// into dist/. See site-pages.ts.

async function write(path: string, content: string | Buffer): Promise<void> {
  await mkdir(dirname(path), { recursive: true })
  await writeFile(path, content)
}

async function loadHistory(directory: string): Promise<HistoryDay[]> {
  let names: string[]
  try {
    names = await readdir(directory)
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === 'ENOENT') return []
    throw error
  }
  return Promise.all(names.filter((name) => /^\d{4}-\d{2}-\d{2}\.json$/.test(name)).sort().map(async (name) => {
    const document = JSON.parse(await readFile(join(directory, name), 'utf8')) as RankingDocument
    return { date: name.slice(0, 10), generatedAt: document.generatedAt, repositories: document.repositories, excluded: document.excluded }
  }))
}

async function run(): Promise<void> {
  const root = resolve(process.cwd())
  const dist = join(root, 'dist')
  const document = JSON.parse(await readFile(join(dist, 'data', 'current.json'), 'utf8')) as RankingDocument
  const history = await loadHistory(join(dist, 'data', 'history'))
  const projects = collectProjects(history, document)
  const pages = new Set(projects.map(({ repository }) => repository.id))

  // A failed image must not block the site: pages then go out without og:image.
  let ogImage: string | null = `og/${document.dataDate}.png`
  try {
    const fonts = ['NotoSansTC-400Regular-subset.ttf', 'NotoSansTC-700Bold-subset.ttf'].map((name) => join(root, 'assets', 'fonts', name))
    await write(join(dist, ogImage), await renderOgImage(ogImageSvg(document), fonts))
  } catch (error) {
    process.stdout.write(`Share image skipped: ${error instanceof Error ? error.message : String(error)}\n`)
    ogImage = null
  }

  const indexPath = join(dist, 'index.html')
  await write(indexPath, prerenderHome(await readFile(indexPath, 'utf8'), document, pages, ogImage))
  await write(join(dist, 'about', 'index.html'), aboutPage(document, ogImage))
  for (const record of projects) {
    await write(join(dist, projectPath(record.repository.fullName), 'index.html'), projectPage(record, ogImage, relatedProjects(record, projects, document.dataDate)))
  }
  await write(join(dist, 'sitemap.xml'), sitemap(document, projects))
  await write(join(dist, 'llms.txt'), llmsTxt(document, pages))
  process.stdout.write(`Prerendered the home page, about page, ${projects.length} project pages, sitemap.xml and llms.txt` +
    `${ogImage ? ` and ${ogImage}` : ''}.\n`)
}

run().catch((error: unknown) => {
  process.stderr.write(`${error instanceof Error ? error.stack ?? error.message : String(error)}\n`)
  process.exitCode = 1
})
