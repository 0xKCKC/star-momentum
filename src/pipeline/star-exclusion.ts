import type { ExcludedRepository, ExclusionReason, RankedRepository, StarAudit } from '../domain/repository'

// The ranking is built on star growth, so farmed stars corrupt its main input. Repositories
// with strong evidence of farming are removed from the Top 50 and the next ranked repository
// moves up. Weaker evidence (25-50% suspicious accounts) stays on the chart with a warning.
//
// Three kinds of evidence, each checked against 45 days of charts before adoption:
// - hollow accounts: most recent stargazers are empty new accounts, or accounts starring
//   several charted repositories at once;
// - star burst: stars arriving faster than any organic spike in the history (the fastest real
//   one, a repository gaining 6,000 stars in a day, peaked at 16 of 100 sampled stars in one
//   minute; farmed ones ran at 30 to 99). This catches farms that use aged, realistic accounts;
// - coordinated batch: several repositories created within hours of each other with almost
//   identical star counts, by different owners or, when the fork counts match as well, by one
//   owner. This needs no API call.

/** At least half of the sampled stargazers are suspicious. */
const FARMED_SHARE = 0.5
const FARMED_MIN_ACCOUNTS = 15
/** Or this many sampled accounts also starred 3+ other charted repositories the same day. */
const FARMED_SHARED_ACCOUNTS = 10
/** Or this many of the sampled stars landed within a single minute. */
const BURST_PER_MINUTE = 25
const BURST_MIN_SAMPLE = 50
const MAX_REFILL_ROUNDS = 3

const BATCH_MIN_SIZE = 3
const BATCH_MAX_AGE_DAYS = 3
const BATCH_CREATED_WITHIN_MS = 12 * 3_600_000
const BATCH_MIN_STARS = 100
/** Star counts within 3% (plus 2) of the smallest in the group. */
const BATCH_STAR_SPREAD = 0.03

export function farmedReason(audit: StarAudit | undefined): ExclusionReason | null {
  if (!audit || audit.sampled === 0) return null
  if ((audit.suspicious >= FARMED_MIN_ACCOUNTS && audit.suspicious / audit.sampled >= FARMED_SHARE) ||
    audit.sharedHollow >= FARMED_SHARED_ACCOUNTS) return 'hollowAccounts'
  if (audit.sampled >= BURST_MIN_SAMPLE && audit.maxPerMinute >= BURST_PER_MINUTE) return 'starBurst'
  return null
}

export function isStarFarmed(audit: StarAudit | undefined): boolean {
  return farmedReason(audit) !== null
}

type BatchCandidate = Pick<RankedRepository, 'id' | 'owner' | 'stars' | 'forks' | 'createdAt'>

/** Ids of repositories in a coordinated batch, mapped to the batch size. */
export function coordinatedBatches(repositories: BatchCandidate[], now: string): Map<number, number> {
  const young = repositories
    .filter(({ stars, createdAt }) => stars >= BATCH_MIN_STARS &&
      Date.parse(now) - Date.parse(createdAt) <= BATCH_MAX_AGE_DAYS * 86_400_000)
    .sort((left, right) => left.stars - right.stars)
  const batches = new Map<number, number>()
  const near = (value: number, base: number) => value <= base * (1 + BATCH_STAR_SPREAD) + 2
  for (const [index, smallest] of young.entries()) {
    if (batches.has(smallest.id)) continue
    const group = [smallest]
    for (const other of young.slice(index + 1)) {
      if (!near(other.stars, smallest.stars)) break
      if (batches.has(other.id)) continue
      if (Math.abs(Date.parse(other.createdAt) - Date.parse(smallest.createdAt)) > BATCH_CREATED_WITHIN_MS) continue
      group.push(other)
    }
    const owners = new Set(group.map(({ owner }) => owner))
    if (owners.size >= BATCH_MIN_SIZE) {
      for (const { id } of group) batches.set(id, group.length)
      continue
    }
    // One owner publishing several repositories at once can be honest, and then interest in
    // each differs. Matching fork counts as well as star counts is not organic.
    for (const owner of owners) {
      const own = group.filter((repository) => repository.owner === owner).sort((left, right) => left.forks - right.forks)
      const matching = own.filter(({ forks }) => near(forks, own[0].forks))
      if (matching.length >= BATCH_MIN_SIZE) for (const { id } of matching) batches.set(id, matching.length)
    }
  }
  return batches
}

interface ExclusionOptions {
  size: number
  now: string
  /** Returns the same repositories with research.starAudit attached where a sample was possible. */
  audit: (repositories: RankedRepository[]) => Promise<RankedRepository[]>
  log?: (message: string) => void
}

function excludedEntry(repository: RankedRepository, reason: ExclusionReason, batchSize?: number): ExcludedRepository {
  return {
    id: repository.id,
    fullName: repository.fullName,
    stars: repository.stars,
    stars24h: repository.signals.stars24h,
    rank: repository.rank,
    reason,
    ...(repository.research.starAudit ? { audit: repository.research.starAudit } : {}),
    ...(batchSize ? { batchSize } : {})
  }
}

export async function excludeStarFarmed(
  ranked: RankedRepository[],
  options: ExclusionOptions
): Promise<{ repositories: RankedRepository[], excluded: ExcludedRepository[] }> {
  const log = options.log ?? (() => undefined)
  const batches = coordinatedBatches(ranked, options.now)
  const kept: RankedRepository[] = []
  const excluded: ExcludedRepository[] = []
  let next = 0

  for (let round = 0; kept.length < options.size && next < ranked.length; round += 1) {
    // Batch members are dropped before sampling, so they cost no API calls.
    const batch: RankedRepository[] = []
    while (batch.length < options.size - kept.length && next < ranked.length) {
      const repository = ranked[next]
      next += 1
      if (batches.has(repository.id)) excluded.push(excludedEntry(repository, 'coordinatedBatch', batches.get(repository.id)))
      else batch.push(repository)
    }
    // After the last audited round the remaining places are filled without a sample.
    const audited = round <= MAX_REFILL_ROUNDS ? await options.audit(batch) : batch
    for (const repository of audited) {
      const reason = farmedReason(repository.research.starAudit)
      if (reason) excluded.push(excludedEntry(repository, reason))
      else kept.push(repository)
    }
  }

  if (excluded.length > 0) {
    log(`Star exclusion: removed ${excluded.length} repositories: ` +
      excluded.map(({ fullName, reason }) => `${fullName} (${reason})`).join(', '))
  }
  return {
    repositories: kept.map((repository, index) => {
      const rank = index + 1
      return { ...repository, rank, rankChange: repository.previousRank === null ? null : repository.previousRank - rank }
    }),
    excluded: excluded.sort((left, right) => left.rank - right.rank)
  }
}

interface PastDay {
  date: string
  excluded?: Array<{ id: number }>
  repositories: Array<Partial<BatchCandidate> & { id: number, research?: { starAudit?: StarAudit } }>
}

/** Ids removed on earlier days, or that would have been under the current rules. */
export function farmedIds(days: PastDay[]): Set<number> {
  const ids = new Set<number>()
  for (const day of days) {
    for (const { id } of day.excluded ?? []) ids.add(id)
    for (const { id, research } of day.repositories) if (isStarFarmed(research?.starAudit)) ids.add(id)
    const complete = day.repositories.filter((repository): repository is BatchCandidate =>
      repository.owner !== undefined && repository.stars !== undefined && repository.forks !== undefined &&
      repository.createdAt !== undefined)
    // History files are named by Hong Kong date; the end of that day is a safe "now" for ages.
    for (const id of coordinatedBatches(complete, `${day.date}T16:00:00Z`).keys()) ids.add(id)
  }
  return ids
}
