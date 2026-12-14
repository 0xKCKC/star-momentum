import type { ExcludedRepository, RankedRepository, StarAudit } from '../domain/repository'

// The ranking is built on star growth, so farmed stars corrupt its main input. A repository
// whose recent stargazers are mostly hollow new accounts, or accounts starring several charted
// repositories at once, is removed from the Top 50 and the next ranked repository moves up.
// Weaker evidence (25-50% suspicious) stays on the chart with the existing warning.

/** At least half of the sampled stargazers are suspicious. */
const FARMED_SHARE = 0.5
const FARMED_MIN_ACCOUNTS = 15
/** Or this many sampled accounts also starred 3+ other charted repositories the same day. */
const FARMED_SHARED_ACCOUNTS = 10
const MAX_REFILL_ROUNDS = 3

export function isStarFarmed(audit: StarAudit | undefined): boolean {
  if (!audit || audit.sampled === 0) return false
  return (audit.suspicious >= FARMED_MIN_ACCOUNTS && audit.suspicious / audit.sampled >= FARMED_SHARE) ||
    audit.sharedHollow >= FARMED_SHARED_ACCOUNTS
}

interface ExclusionOptions {
  size: number
  /** Returns the same repositories with research.starAudit attached where a sample was possible. */
  audit: (repositories: RankedRepository[]) => Promise<RankedRepository[]>
  log?: (message: string) => void
}

export async function excludeStarFarmed(
  ranked: RankedRepository[],
  options: ExclusionOptions
): Promise<{ repositories: RankedRepository[], excluded: ExcludedRepository[] }> {
  const log = options.log ?? (() => undefined)
  const kept: RankedRepository[] = []
  const excluded: ExcludedRepository[] = []
  let next = 0

  for (let round = 0; kept.length < options.size && next < ranked.length; round += 1) {
    const batch = ranked.slice(next, next + options.size - kept.length)
    next += batch.length
    // After the last audited round the remaining places are filled without a sample.
    const audited = round <= MAX_REFILL_ROUNDS ? await options.audit(batch) : batch
    for (const repository of audited) {
      const audit = repository.research.starAudit
      if (isStarFarmed(audit)) {
        excluded.push({
          id: repository.id,
          fullName: repository.fullName,
          stars: repository.stars,
          stars24h: repository.signals.stars24h,
          rank: repository.rank,
          audit: audit!
        })
      } else {
        kept.push(repository)
      }
    }
  }

  if (excluded.length > 0) {
    log(`Star exclusion: removed ${excluded.length} repositories with farmed stars: ${excluded.map(({ fullName }) => fullName).join(', ')}`)
  }
  return {
    repositories: kept.map((repository, index) => {
      const rank = index + 1
      return { ...repository, rank, rankChange: repository.previousRank === null ? null : repository.previousRank - rank }
    }),
    excluded
  }
}

/** Ids removed for farmed stars on earlier days, or flagged that strongly before removal existed. */
export function farmedIds(days: Array<{
  excluded?: Array<{ id: number }>
  repositories: Array<{ id: number, research?: { starAudit?: StarAudit } }>
}>): Set<number> {
  const ids = new Set<number>()
  for (const day of days) {
    for (const { id } of day.excluded ?? []) ids.add(id)
    for (const { id, research } of day.repositories) if (isStarFarmed(research?.starAudit)) ids.add(id)
  }
  return ids
}
