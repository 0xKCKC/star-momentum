// @vitest-environment node
import { describe, expect, it, vi } from 'vitest'
import type { RankedRepository, StarAudit } from '../domain/repository'
import { excludeStarFarmed, isStarFarmed } from './star-exclusion'
import { rankedRepository } from './test-repository'

function audit(suspicious: number, sharedHollow = 0, sampled = 100): StarAudit {
  return { sampled, suspicious, freshHollow: suspicious, sharedHollow, maxPerMinute: 1, flagged: suspicious >= 25 }
}

describe('isStarFarmed', () => {
  it('needs half the sample to be suspicious, or many accounts shared across the chart', () => {
    expect(isStarFarmed(audit(62))).toBe(true)
    expect(isStarFarmed(audit(31, 16))).toBe(true)
    expect(isStarFarmed(audit(44))).toBe(false)
    expect(isStarFarmed(audit(12, 0, 20))).toBe(false)
    expect(isStarFarmed(undefined)).toBe(false)
  })
})

describe('excludeStarFarmed', () => {
  const ranked = Array.from({ length: 8 }, (_, index) => ({ ...rankedRepository(index + 1, ''), previousRank: index + 1 }))
  const farmed = new Map([[2, audit(97)], [3, audit(60)], [6, audit(90)], [7, audit(30)]])
  const withAudits = async (repositories: RankedRepository[]) => repositories.map((repository) => ({
    ...repository,
    research: { ...repository.research, starAudit: farmed.get(repository.id) ?? audit(2) }
  }))

  it('removes farmed repositories, refills from the next ranks and renumbers', async () => {
    const auditSpy = vi.fn(withAudits)

    const { repositories, excluded } = await excludeStarFarmed(ranked, { size: 5, audit: auditSpy })

    expect(repositories.map(({ id }) => id)).toEqual([1, 4, 5, 7, 8])
    expect(repositories.map(({ rank }) => rank)).toEqual([1, 2, 3, 4, 5])
    expect(repositories[1].rankChange).toBe(2)
    expect(excluded.map(({ id, rank }) => [id, rank])).toEqual([[2, 2], [3, 3], [6, 6]])
    // Refills are audited too: first the Top 5, then ranks 6-7, then rank 8.
    expect(auditSpy.mock.calls.map(([batch]) => batch.map(({ id }) => id))).toEqual([[1, 2, 3, 4, 5], [6, 7], [8]])
  })

  it('leaves the chart alone when nothing is farmed', async () => {
    const { repositories, excluded } = await excludeStarFarmed(ranked.slice(0, 5), {
      size: 5,
      audit: async (batch) => batch
    })

    expect(repositories).toEqual(ranked.slice(0, 5).map((repository) => ({ ...repository, rankChange: 0 })))
    expect(excluded).toEqual([])
  })
})
