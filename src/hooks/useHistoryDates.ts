import { useEffect, useState } from 'react'

/** Dates (YYYY-MM-DD, oldest first) that have a stored chart; empty until loaded or if unavailable. */
export function useHistoryDates(): string[] {
  const [dates, setDates] = useState<string[]>([])

  useEffect(() => {
    const controller = new AbortController()
    fetch(`${import.meta.env.BASE_URL}data/dates.json`, { signal: controller.signal, cache: 'no-cache' })
      .then((response) => (response.ok ? response.json() as Promise<unknown> : []))
      .then((value) => {
        if (Array.isArray(value)) setDates(value.filter((item): item is string => typeof item === 'string'))
      })
      .catch(() => undefined)
    return () => controller.abort()
  }, [])

  return dates
}
