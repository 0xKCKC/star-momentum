// @vitest-environment node
import { describe, expect, it, vi } from 'vitest'
import type { RankedRepository, StarAudit } from '../domain/repository'
import { coordinatedBatches, excludeStarFarmed, farmedIds, farmedReason, isStarFarmed } from './star-exclusion'
import { rankedRepository } from './test-repository'

function audit(suspicious: number, sharedHollow = 0, sampled = 100, maxPerMinute = 1): StarAudit {
  return { sampled, suspicious, freshHollow: suspicious, sharedHollow, maxPerMinute, flagged: suspicious >= 25 }
}

const now = '2026-12-10T12:00:00Z'

describe('isStarFarmed', () => {
  it('needs half the sample to be suspicious, or many accounts shared across the chart', () => {
    expect(isStarFarmed(audit(62))).toBe(true)
    expect(isStarFarmed(audit(31, 16))).toBe(true)
    expect(isStarFarmed(audit(44))).toBe(false)
    expect(isStarFarmed(audit(12, 0, 20))).toBe(false)
    expect(isStarFarmed(undefined)).toBe(false)
  })

  it('treats stars arriving within one minute as farmed even from realistic accounts', () => {
    expect(farmedReason(audit(4, 3, 100, 31))).toBe('starBurst')
    // The fastest organic spike in the history peaked at 16 per minute.
    expect(farmedReason(audit(1, 0, 100, 16))).toBeNull()
    expect(farmedReason(audit(1, 0, 30, 28))).toBeNull()
    expect(farmedReason(audit(60, 0, 100, 40))).toBe('hollowAccounts')
  })
})

describe('coordinatedBatches', () => {
  const repo = (id: number, owner: string, stars: number, createdAt: string, forks = id * 7) => ({ id, owner, stars, forks, createdAt })

  it('finds repositories by different owners created together with near-identical stars', () => {
    const batches = coordinatedBatches([
      repo(1, 'a', 586, '2026-12-10T02:00:00Z'),
      repo(2, 'b', 587, '2026-12-10T02:10:00Z'),
      repo(3, 'c', 595, '2026-12-10T03:00:00Z'),
      repo(4, 'd', 590, '2026-12-08T00:00:00Z'),
      repo(5, 'e', 2630, '2026-12-10T01:00:00Z')
    ], now)

    expect([...batches]).toEqual([[1, 3], [2, 3], [3, 3]])
  })

  it('counts one owner\'s repositories only when their fork counts match too', () => {
    const published = (forks: number[]) => forks.map((count, index) =>
      repo(index + 1, 'vendor', 242 + (index === 0 ? 1 : 0), `2026-12-10T00:4${index}:00Z`, count))

    expect([...coordinatedBatches(published([109, 108, 108, 108]), now).keys()]).toEqual([2, 3, 4, 1])
    expect(coordinatedBatches(published([109, 40, 12, 75]), now).size).toBe(0)
  })

  it('includes every repository of a multi-owner batch, also two by the same owner', () => {
    const batches = coordinatedBatches([
      repo(1, 'a', 650, '2026-12-10T02:00:00Z'), repo(2, 'b', 651, '2026-12-10T02:10:00Z'),
      repo(3, 'c', 652, '2026-12-10T02:20:00Z'), repo(4, 'a', 653, '2026-12-10T02:30:00Z')
    ], now)

    expect([...batches.values()]).toEqual([4, 4, 4, 4])
  })

  it('ignores pairs, one owner\'s own repositories, small star counts and older repositories', () => {
    expect(coordinatedBatches([
      repo(1, 'a', 586, '2026-12-10T02:00:00Z'), repo(2, 'b', 587, '2026-12-10T02:10:00Z')
    ], now).size).toBe(0)
    expect(coordinatedBatches([
      repo(1, 'a', 586, '2026-12-10T02:00:00Z'), repo(2, 'a', 587, '2026-12-10T02:10:00Z'), repo(3, 'a', 588, '2026-12-10T02:20:00Z')
    ], now).size).toBe(0)
    expect(coordinatedBatches([
      repo(1, 'a', 12, '2026-12-10T02:00:00Z'), repo(2, 'b', 12, '2026-12-10T02:10:00Z'), repo(3, 'c', 13, '2026-12-10T02:20:00Z')
    ], now).size).toBe(0)
    expect(coordinatedBatches([
      repo(1, 'a', 586, '2026-11-10T02:00:00Z'), repo(2, 'b', 587, '2026-11-10T02:10:00Z'), repo(3, 'c', 588, '2026-11-10T02:20:00Z')
    ], now).size).toBe(0)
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

    const { repositories, excluded } = await excludeStarFarmed(ranked, { size: 5, now, audit: auditSpy })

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
      now,
      audit: async (batch) => batch
    })

    expect(repositories).toEqual(ranked.slice(0, 5).map((repository) => ({ ...repository, rankChange: 0 })))
    expect(excluded).toEqual([])
  })

  it('drops a coordinated batch before sampling and records why', async () => {
    const batchMember = (id: number, owner: string, stars: number): RankedRepository => ({
      ...rankedRepository(id, ''), owner, stars, createdAt: '2026-12-10T02:00:00Z', previousRank: null
    })
    const pool = [ranked[0], batchMember(21, 'x', 586), batchMember(22, 'y', 587), batchMember(23, 'z', 588), ranked[3], ranked[4]]
      .map((repository, index) => ({ ...repository, rank: index + 1 }))
    const auditSpy = vi.fn(withAudits)

    const { repositories, excluded } = await excludeStarFarmed(pool, { size: 3, now, audit: auditSpy })

    expect(repositories.map(({ id }) => id)).toEqual([1, 4, 5])
    expect(excluded.map(({ id, reason, batchSize, audit: sample }) => [id, reason, batchSize, sample])).toEqual([
      [21, 'coordinatedBatch', 3, undefined], [22, 'coordinatedBatch', 3, undefined], [23, 'coordinatedBatch', 3, undefined]
    ])
    expect(auditSpy.mock.calls.flatMap(([batch]) => batch.map(({ id }) => id))).toEqual([1, 4, 5])
  })
})

describe('farmedIds', () => {
  it('collects removed repositories and ones the current rules would remove from past days', () => {
    const ids = farmedIds([{
      date: '2026-12-10',
      excluded: [{ id: 9 }],
      repositories: [
        { id: 1, owner: 'a', stars: 586, forks: 3, createdAt: '2026-12-10T02:00:00Z' },
        { id: 2, owner: 'b', stars: 587, forks: 9, createdAt: '2026-12-10T02:10:00Z' },
        { id: 3, owner: 'c', stars: 588, forks: 40, createdAt: '2026-12-10T02:20:00Z' },
        { id: 4, owner: 'd', stars: 4000, forks: 1, createdAt: '2026-12-01T00:00:00Z', research: { starAudit: audit(97) } },
        { id: 5, owner: 'e', stars: 9000, forks: 1, createdAt: '2026-12-01T00:00:00Z', research: { starAudit: audit(2) } }
      ]
    }])

    expect([...ids].sort()).toEqual([1, 2, 3, 4, 9])
  })
})
