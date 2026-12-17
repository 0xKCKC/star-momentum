import { CaretLeft, CaretRight } from '@phosphor-icons/react'

interface DateNavProps {
  /** Dates with a stored chart, oldest first; the last one is today. */
  dates: string[]
  /** The date shown, or null for the latest chart. */
  date: string | null
  onDateChange: (date: string | null) => void
}

/** Steps through the stored daily charts. Hidden until the list of dates is known. */
export function DateNav({ dates, date, onDateChange }: DateNavProps) {
  if (dates.length < 2) return null
  const latest = dates[dates.length - 1]
  const shown = date ?? latest
  const index = dates.indexOf(shown)
  const go = (target: string | undefined) => {
    if (target) onDateChange(target === latest ? null : target)
  }

  return (
    <div className="date-nav" role="group" aria-label="選擇榜單日期">
      <button type="button" onClick={() => go(dates[index - 1])} disabled={index <= 0} aria-label="前一日">
        <CaretLeft size={16} aria-hidden="true" />
      </button>
      <input
        type="date"
        value={shown}
        min={dates[0]}
        max={latest}
        aria-label="榜單日期"
        onChange={(event) => {
          // Snap to the nearest stored day at or before the chosen one.
          const chosen = [...dates].reverse().find((item) => item <= event.target.value)
          go(chosen ?? dates[0])
        }}
      />
      <button type="button" onClick={() => go(dates[index + 1])} disabled={index < 0 || index >= dates.length - 1} aria-label="後一日">
        <CaretRight size={16} aria-hidden="true" />
      </button>
    </div>
  )
}
