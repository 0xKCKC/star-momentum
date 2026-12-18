// @vitest-environment node
import { TypeSafeClient } from '@typesafe-ai/sdk'
import { describe, expect, it } from 'vitest'
import { addEaseLabels, easeFromAnswers, flagsFromAnswers, setupExcerpt } from './jev-ease'
import { rankedRepository } from './test-repository'

const now = new Date('2026-11-06T08:00:00Z')
const readme = '# Tool\nA desktop app that cleans up your TV.\n## Features\nMany.\n## Download\nGet the installer from Releases.\n## Build\nnpm run build'

function clientChoosing(level: string, clickOnly = 0.9, noSource = 0.05, promo = 0.05) {
  const states: unknown[] = []
  const client = new TypeSafeClient({
    apiKey: 'test-key',
    logLevel: 'off',
    retry: { maxRetries: 0 },
    fetch: async (_url, init) => {
      const body = JSON.parse(String(init?.body))
      states.push(body.state)
      return new Response(JSON.stringify({
        model: 'jev-1',
        usage: { input_tokens: 100, output_tokens: 1 },
        answers: {
          ease: { type: 'choice', choice: level, confidence: 0.8, probabilities: { [level]: 0.8 } },
          clickOnly: { type: 'noul', noul: clickOnly },
          noSource: { type: 'noul', noul: noSource },
          promo: { type: 'noul', noul: promo }
        }
      }), { status: 200, headers: { 'content-type': 'application/json' } })
    }
  })
  return { client, states }
}

describe('setupExcerpt', () => {
  it('keeps the opening and the download section', () => {
    const long = `# Tool\n${'Intro text. '.repeat(200)}\n## Download\nGet the installer from Releases.`
    const excerpt = setupExcerpt(long)
    expect(excerpt.startsWith('# Tool')).toBe(true)
    expect(excerpt).toContain('Get the installer from Releases.')
    expect(excerpt.length).toBeLessThan(long.length)
  })
})

describe('easeFromAnswers', () => {
  it('only keeps ready when a non-programmer could start by clicking', () => {
    expect(easeFromAnswers('ready', 0.8)).toBe('ready')
    expect(easeFromAnswers('ready', 0.3)).toBe('cli')
    expect(easeFromAnswers('code', 0.9)).toBe('code')
    expect(easeFromAnswers('nonsense', 0.9)).toBeNull()
  })
})

describe('flagsFromAnswers', () => {
  it('flags a missing source only when GitHub found no code either', () => {
    const noCode = { ...rankedRepository(1, 'Teaser'), language: null }
    expect(flagsFromAnswers(noCode, 0.9, 0.1)).toEqual(['noSource'])
    expect(flagsFromAnswers(rankedRepository(1, 'Has code'), 0.9, 0.1)).toEqual([])
    expect(flagsFromAnswers(rankedRepository(1, 'Course funnel'), 0.1, 0.8)).toEqual(['promo'])
  })
})

describe('addEaseLabels', () => {
  it('labels repositories with a README and skips those without one', async () => {
    const { client, states } = clientChoosing('ready')
    const repositories = [rankedRepository(1, 'TV cleaner'), rankedRepository(2, 'No readme')]
    const [labelled, skipped] = await addEaseLabels(repositories, {
      client,
      readmes: new Map([[1, readme], [2, '']]),
      now
    })

    expect(labelled.research.ease).toEqual({ level: 'ready', judgedAt: now.toISOString(), version: 3 })
    expect(skipped.research.ease).toBeUndefined()
    expect(JSON.stringify(states[0])).toContain('Get the installer from Releases.')
  })

  it('reuses a recent label while the description is unchanged', async () => {
    const { client, states } = clientChoosing('code')
    const earlier = {
      ...rankedRepository(1, 'Same'),
      research: { ...rankedRepository(1, 'Same').research, ease: { level: 'cli' as const, judgedAt: '2026-11-05T08:00:00Z', version: 3 } }
    }
    const [result] = await addEaseLabels([rankedRepository(1, 'Same')], {
      client, readmes: new Map([[1, readme]]), now, previous: [earlier]
    })
    expect(result.research.ease?.level).toBe('cli')
    expect(states).toHaveLength(0)
  })

  it('judges labels from an older question version again', async () => {
    const { client, states } = clientChoosing('ready', 0.2)
    const earlier = {
      ...rankedRepository(1, 'Same'),
      research: { ...rankedRepository(1, 'Same').research, ease: { level: 'ready' as const, judgedAt: '2026-11-05T08:00:00Z' } }
    }
    const [result] = await addEaseLabels([rankedRepository(1, 'Same')], {
      client, readmes: new Map([[1, readme]]), now, previous: [earlier]
    })
    expect(result.research.ease?.level).toBe('cli')
    expect(states).toHaveLength(1)
  })

  it('adds README warnings after existing risks, with their cautions in the same order', async () => {
    const { client } = clientChoosing('reading', 0.1, 0.1, 0.9)
    const repository = {
      ...rankedRepository(1, 'Trading course'),
      research: { ...rankedRepository(1, '').research, risks: ['crypto' as const], cautions: ['crypto caution', 'general caution'] }
    }
    const [result] = await addEaseLabels([repository], { client, readmes: new Map([[1, readme]]), now })
    expect(result.research.risks).toEqual(['crypto', 'promo'])
    expect(result.research.cautions[0]).toBe('crypto caution')
    expect(result.research.cautions[1]).toContain('推廣')
    expect(result.research.cautions[2]).toBe('general caution')
    expect(result.research.ease?.flags).toEqual(['promo'])
  })

  it('ignores an unknown choice and skips without a key', async () => {
    const { client } = clientChoosing('something-else')
    const [result] = await addEaseLabels([rankedRepository(1, 'Tool')], { client, readmes: new Map([[1, readme]]), now })
    expect(result.research.ease).toBeUndefined()

    const input = [rankedRepository(1, 'Tool')]
    expect(await addEaseLabels(input, { readmes: new Map(), now })).toBe(input)
  })
})
