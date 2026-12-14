import { ShieldWarning } from '@phosphor-icons/react'
import type { ExcludedRepository } from '../domain/repository'

function evidence(repository: ExcludedRepository): string {
  if (repository.reason === 'coordinatedBatch') {
    return `與另外 ${(repository.batchSize ?? 3) - 1} 個不同帳戶的項目在相近時間建立，star 數幾乎相同`
  }
  const audit = repository.audit
  if (!audit) return '加星帳戶異常'
  return repository.reason === 'starBurst'
    ? `抽查 ${audit.sampled} 個加星，其中 ${audit.maxPerMinute} 個在同一分鐘內出現`
    : `抽查 ${audit.sampled} 個加星帳戶，${audit.suspicious} 個可疑`
}
import { formatCompactNumber } from '../utils/format'

interface ExcludedNoteProps {
  excluded: ExcludedRepository[]
}

/** Repositories removed for farmed stars. Names are plain text on purpose: no links to them. */
export function ExcludedNote({ excluded }: ExcludedNoteProps) {
  if (excluded.length === 0) return null

  return (
    <details className="excluded-note">
      <summary>
        <ShieldWarning size={16} aria-hidden="true" />
        今日有 {excluded.length} 個項目因疑似刷星被移出榜單
      </summary>
      <p>
        這些項目的 star 增長足以上榜，但有明確的刷星跡象：加星帳戶大多是空白新帳戶、stars 在極短時間內湧入，或多個不同帳戶的項目同時建立而 star 數幾乎相同。
        這類項目常見於惡意軟件和釣魚，請勿下載其執行檔。
      </p>
      <ul>
        {excluded.map((repository) => (
          <li key={repository.id}>
            <span className="excluded-name">{repository.fullName}</span>
            <span>原本第 {repository.rank} 名，{formatCompactNumber(repository.stars)} stars；{evidence(repository)}</span>
          </li>
        ))}
      </ul>
    </details>
  )
}
