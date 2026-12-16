import { riskCautions, type PublisherProfile, type RankedRepository } from '../domain/repository'

// Looks up the account behind each Top 50 repository (one public REST call each). A brand-new
// account publishing a ready-to-run program is how most of the farmed malware repositories in
// the history looked, so that combination gets a warning. It never changes scores or ranks, and
// a failed lookup just leaves the repository without a profile.

const CONCURRENCY = 5
/** The account was registered at most this many days before the repository was created. */
const NEW_ACCOUNT_DAYS = 30
/** An account with this many followers has a reputation of its own. */
const ESTABLISHED_FOLLOWERS = 100
const DAY = 86_400_000

type Fetch = typeof fetch

interface PublisherOptions {
  token?: string
  fetchImpl?: Fetch
  log?: (message: string) => void
}

interface UserResponse {
  type?: string
  created_at?: string
  public_repos?: number
  followers?: number
}

async function lookup(fetchImpl: Fetch, owner: string, token?: string): Promise<PublisherProfile | null> {
  const response = await fetchImpl(`https://api.github.com/users/${encodeURIComponent(owner)}`, {
    headers: {
      Accept: 'application/vnd.github+json',
      'User-Agent': 'star-momentum',
      ...(token ? { Authorization: `Bearer ${token}` } : {})
    },
    signal: AbortSignal.timeout(15_000)
  })
  if (response.status === 404) return null
  if (!response.ok) throw new Error(`GitHub users API ${response.status}`)
  const body = await response.json() as UserResponse
  if (!body.created_at) return null
  return {
    type: body.type === 'Organization' ? 'Organization' : 'User',
    createdAt: body.created_at,
    publicRepos: body.public_repos ?? 0,
    followers: body.followers ?? 0
  }
}

/**
 * True when a little-known account was registered shortly before it created this repository.
 * An account newer than the repository means the repository was transferred to it, which is
 * what projects do when they move to their own organization, so that does not count.
 */
export function isNewPublisher(repository: Pick<RankedRepository, 'createdAt'>, publisher: PublisherProfile): boolean {
  const accountAgeAtCreation = Date.parse(repository.createdAt) - Date.parse(publisher.createdAt)
  return accountAgeAtCreation >= 0 && accountAgeAtCreation <= NEW_ACCOUNT_DAYS * DAY &&
    publisher.followers < ESTABLISHED_FOLLOWERS
}

export function publisherEvidence(publisher: PublisherProfile): string {
  const kind = publisher.type === 'Organization' ? '組織' : '個人帳戶'
  return `發佈者：${kind}，${publisher.createdAt.slice(0, 10)} 註冊，公開項目 ${publisher.publicRepos} 個，追隨者 ${publisher.followers} 人`
}

export async function addPublisherProfiles(
  repositories: RankedRepository[],
  options: PublisherOptions = {}
): Promise<RankedRepository[]> {
  const log = options.log ?? (() => undefined)
  const fetchImpl = options.fetchImpl ?? fetch
  const profiles = new Map<string, PublisherProfile>()
  const owners = [...new Set(repositories.map(({ owner }) => owner))]
  let failures = 0

  const worker = async () => {
    for (let owner = owners.shift(); owner; owner = owners.shift()) {
      try {
        const profile = await lookup(fetchImpl, owner, options.token)
        if (profile) profiles.set(owner, profile)
      } catch (error) {
        failures += 1
        if (failures === 1) log(`Publisher lookup failed for ${owner}: ${error instanceof Error ? error.message : String(error)}`)
        if (failures >= 5) owners.length = 0
      }
    }
  }
  await Promise.all(Array.from({ length: CONCURRENCY }, worker))

  let warned = 0
  const result = repositories.map((repository) => {
    const publisher = profiles.get(repository.owner)
    if (!publisher) return repository
    const warn = repository.research.ease?.level === 'ready' && isNewPublisher(repository, publisher)
    if (warn) warned += 1
    const risks = repository.research.risks ?? []
    return {
      ...repository,
      research: {
        ...repository.research,
        publisher,
        evidence: [...repository.research.evidence, publisherEvidence(publisher)],
        ...(warn ? {
          // Risk cautions lead the list, in the same order as the flags.
          risks: [...risks, 'newPublisherBinary' as const],
          cautions: [
            ...repository.research.cautions.slice(0, risks.length),
            riskCautions.newPublisherBinary,
            ...repository.research.cautions.slice(risks.length)
          ]
        } : {})
      }
    }
  })
  log(`Publishers: ${profiles.size} profiles for ${repositories.length} repositories (${failures} failed); ` +
    `${warned} ready-to-run programs from accounts registered within ${NEW_ACCOUNT_DAYS} days of the repository.`)
  return result
}
