import { useEffect, useState } from 'react'
import type { RankingDocument } from '../domain/repository'

interface RankingDataState {
  data: RankingDocument | null
  /** True until the first document arrives. */
  loading: boolean
  /** True while another date is loading and the previous document is still shown. */
  switching: boolean
  error: string | null
}

/** Loads the latest chart, or the stored chart of a past date (YYYY-MM-DD). */
export function useRankingData(date: string | null = null): RankingDataState {
  const [state, setState] = useState<RankingDataState>({
    data: null,
    loading: true,
    switching: false,
    error: null
  })

  useEffect(() => {
    const controller = new AbortController()
    const path = date ? `data/history/${date}.json` : 'data/current.json'
    setState((current) => ({ ...current, switching: current.data !== null }))

    // GitHub Pages lets browsers cache files for 10 minutes; revalidate so a fresh update shows at once.
    fetch(`${import.meta.env.BASE_URL}${path}`, { signal: controller.signal, cache: 'no-cache' })
      .then((response) => {
        if (!response.ok) throw new Error(`排行榜讀取失敗 (${response.status})`)
        return response.json() as Promise<RankingDocument>
      })
      .then((data) => setState({ data, loading: false, switching: false, error: null }))
      .catch((error: unknown) => {
        if (controller.signal.aborted) return
        setState({
          data: null,
          loading: false,
          switching: false,
          error: error instanceof Error ? error.message : '排行榜讀取失敗'
        })
      })

    return () => controller.abort()
  }, [date])

  return state
}
