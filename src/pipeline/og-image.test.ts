// @vitest-environment node
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import type { RankingDocument } from '../domain/repository'
import { FONT_CHARACTERS, ogImageSvg, renderOgImage } from './og-image'
import { rankedRepository } from './test-repository'

const document = {
  schemaVersion: 1,
  generatedAt: '2026-12-30T08:01:00.000Z',
  dataDate: '2026-12-30',
  status: 'live',
  source: 'github-live',
  methodologyVersion: '1.3.3',
  stats: { candidateCount: 800, rankedCount: 6, historyDays: 100 },
  repositories: Array.from({ length: 6 }, (_, index) => ({
    ...rankedRepository(index + 1, 'Tool'),
    fullName: index === 0 ? `owner/${'a'.repeat(60)}&<x>` : `owner/repo${index + 1}`
  }))
} as RankingDocument

describe('ogImageSvg', () => {
  it('only uses Chinese characters that the subset fonts contain', () => {
    const svg = ogImageSvg(document)
    const missing = [...new Set(svg.match(/[\u3400-\u9fff]/g) ?? [])].filter((character) => !FONT_CHARACTERS.includes(character))
    expect(missing).toEqual([])
  })

  it('lists the top five, shortens long names and escapes markup', () => {
    const svg = ogImageSvg(document)
    expect(svg).toContain('owner/repo5')
    expect(svg).not.toContain('owner/repo6')
    expect(svg).toContain('…')
    expect(svg).not.toContain('<x>')
  })
})

describe('renderOgImage', () => {
  it('renders a 1200×630 PNG with the committed fonts', async () => {
    const fonts = ['NotoSansTC-400Regular-subset.ttf', 'NotoSansTC-700Bold-subset.ttf'].map((name) => join(process.cwd(), 'assets', 'fonts', name))
    const png = await renderOgImage(ogImageSvg(document), fonts)
    expect(png.subarray(1, 4).toString()).toBe('PNG')
    expect(png.readUInt32BE(16)).toBe(1200)
    expect(png.readUInt32BE(20)).toBe(630)
  })
})
