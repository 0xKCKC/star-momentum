// @vitest-environment node
import { describe, expect, it, vi } from 'vitest'
import type { EaseLevel, RankedRepository } from '../domain/repository'
import { addPublisherProfiles, isNewPublisher } from './publisher'
import { rankedRepository } from './test-repository'

function repo(id: number, owner: string, ease: EaseLevel, createdAt = '2026-12-10T00:00:00Z'): RankedRepository {
  const repository = { ...rankedRepository(id, ''), owner, createdAt }
  repository.research = { ...repository.research, cautions: ['一般提示'], ease: { level: ease, judgedAt: createdAt } }
  return repository
}

function users(profiles: Record<string, object | number>) {
  return vi.fn(async (url: string | URL | Request) => {
    const profile = profiles[String(url).split('/').pop()!]
    return typeof profile === 'number' ? new Response('', { status: profile }) : new Response(JSON.stringify(profile))
  })
}

const fresh = { type: 'User', created_at: '2026-12-09T20:00:00Z', public_repos: 1, followers: 0 }
const established = { type: 'Organization', created_at: '2019-03-01T00:00:00Z', public_repos: 80, followers: 5000 }

describe('isNewPublisher', () => {
  it('compares the account with the repository, not with today', () => {
    const profile = { type: 'User' as const, createdAt: '2026-11-20T00:00:00Z', publicRepos: 1, followers: 0 }

    expect(isNewPublisher({ createdAt: '2026-12-10T00:00:00Z' }, profile)).toBe(true)
    expect(isNewPublisher({ createdAt: '2027-03-01T00:00:00Z' }, profile)).toBe(false)
  })

  it('does not count a repository moved to a newer account, or an account with a following', () => {
    const organization = { type: 'Organization' as const, createdAt: '2026-10-27T00:00:00Z', publicRepos: 16, followers: 317 }

    expect(isNewPublisher({ createdAt: '2026-10-03T00:00:00Z' }, organization)).toBe(false)
    expect(isNewPublisher({ createdAt: '2026-11-01T00:00:00Z' }, organization)).toBe(false)
    expect(isNewPublisher({ createdAt: '2026-11-01T00:00:00Z' }, { ...organization, followers: 3 })).toBe(true)
  })
})

describe('addPublisherProfiles', () => {
  it('warns about ready-to-run programs from accounts registered just before the repository', async () => {
    const fetchImpl = users({ newbie: fresh, bigco: established })
    const input = [repo(1, 'newbie', 'ready'), repo(2, 'newbie', 'code'), repo(3, 'bigco', 'ready')]
    input[0].research.risks = ['crypto']
    input[0].research.cautions = ['加密貨幣提示', '一般提示']

    const [binary, library, trusted] = await addPublisherProfiles(input, { fetchImpl })

    expect(binary.research.risks).toEqual(['crypto', 'newPublisherBinary'])
    expect(binary.research.cautions[0]).toBe('加密貨幣提示')
    expect(binary.research.cautions[1]).toContain('下載前請核實來源')
    expect(binary.research.cautions[2]).toBe('一般提示')
    expect(binary.research.evidence).toContain('發佈者：個人帳戶，2026-12-09 註冊，公開項目 1 個，追隨者 0 人')
    expect(library.research.risks).toBeUndefined()
    expect(library.research.publisher?.publicRepos).toBe(1)
    expect(trusted.research.risks).toBeUndefined()
    expect(trusted.research.publisher?.type).toBe('Organization')
    // One lookup per owner.
    expect(fetchImpl).toHaveBeenCalledTimes(2)
  })

  it('leaves repositories untouched when the lookup fails or the account is gone', async () => {
    const input = [repo(1, 'gone', 'ready'), repo(2, 'broken', 'ready')]

    const result = await addPublisherProfiles(input, { fetchImpl: users({ gone: 404, broken: 500 }) })

    expect(result).toEqual(input)
  })
})
