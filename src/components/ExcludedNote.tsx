import { ShieldWarning } from '@phosphor-icons/react'
import type { ExcludedRepository } from '../domain/repository'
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
        這些項目的 star 增長足以上榜，但抽查最近的加星帳戶後，發現大部分是資料空白的新帳戶，或同一批帳戶同時為多個上榜項目加星。
        這類項目常見於惡意軟件和釣魚，請勿下載其執行檔。
      </p>
      <ul>
        {excluded.map((repository) => (
          <li key={repository.id}>
            <span className="excluded-name">{repository.fullName}</span>
            <span>
              原本第 {repository.rank} 名，{formatCompactNumber(repository.stars)} stars；抽查 {repository.audit.sampled} 個加星帳戶，
              {repository.audit.suspicious} 個可疑
            </span>
          </li>
        ))}
      </ul>
    </details>
  )
}
