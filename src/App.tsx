import { useDeferredValue, useEffect, useMemo, useState } from 'react'
import type { EaseLevel, RepositoryCategory } from './domain/repository'
import { useHistoryDates } from './hooks/useHistoryDates'
import { usePeriodRanking } from './hooks/usePeriodRanking'
import { useRankingData } from './hooks/useRankingData'
import { DateNav } from './components/DateNav'
import { ExcludedNote } from './components/ExcludedNote'
import { FilterBar } from './components/FilterBar'
import { Header } from './components/Header'
import { HeroSummary } from './components/HeroSummary'
import { Methodology } from './components/Methodology'
import { PeriodList } from './components/PeriodList'
import { PeriodTabs, type ChartView } from './components/PeriodTabs'
import { Podium } from './components/Podium'
import { RankingList } from './components/RankingList'
import { PageState } from './components/PageState'
import { farmedIds } from './pipeline/star-exclusion'

function dateFromUrl(): string | null {
  const value = new URLSearchParams(window.location.search).get('date')
  return value && /^\d{4}-\d{2}-\d{2}$/.test(value) ? value : null
}

export function App() {
  const [date, setDate] = useState<string | null>(dateFromUrl)
  const { data, loading, switching, error } = useRankingData(date)
  const dates = useHistoryDates()
  const [category, setCategory] = useState<RepositoryCategory | 'all'>('all')
  const [ease, setEase] = useState<EaseLevel | 'all'>('all')
  const [query, setQuery] = useState('')
  const [newOnly, setNewOnly] = useState(false)
  const [view, setView] = useState<ChartView>('today')
  const periodRanking = usePeriodRanking(view === 'today' ? null : view)

  const deferredQuery = useDeferredValue(query)

  // Keep the address shareable: ?date=YYYY-MM-DD for a past chart, nothing for today.
  useEffect(() => {
    const url = new URL(window.location.href)
    if (date) url.searchParams.set('date', date)
    else url.searchParams.delete('date')
    window.history.replaceState(null, '', url)
  }, [date])

  // A date with no stored chart (a mistyped link) falls back to today instead of an error page.
  useEffect(() => {
    if (error && date) setDate(null)
  }, [error, date])

  // A past chart may hold repositories that were only later recognised as star-farmed.
  const hidden = useMemo(
    () => (date && data ? farmedIds([{ date: data.dataDate, excluded: data.excluded, repositories: data.repositories }]) : new Set<number>()),
    [date, data]
  )

  const searchIndex = useMemo(() => (data?.repositories ?? []).filter(({ id }) => !hidden.has(id)).map((repository) => ({
    repository,
    searchFields: [
      repository.fullName,
      repository.description,
      repository.research.introduction?.text ?? '',
      repository.language ?? '',
      ...repository.topics
    ].map((value) => value.toLowerCase())
  })), [data, hidden])

  const filteredRepositories = useMemo(() => {
    const normalizedQuery = deferredQuery.trim().toLowerCase()

    return searchIndex
      .filter(({ repository, searchFields }) => {
        const matchesCategory = category === 'all' || repository.categories.includes(category)
        const matchesEase = ease === 'all' || repository.research.ease?.level === ease
        const matchesNew = !newOnly || repository.research.chart?.days === 1
        const matchesQuery = !normalizedQuery || searchFields.some((value) => value.includes(normalizedQuery))

        return matchesCategory && matchesEase && matchesNew && matchesQuery
      })
      .map(({ repository }) => repository)
  }, [category, ease, newOnly, deferredQuery, searchIndex])
  const filteredPeriod = useMemo(() => {
    const normalizedQuery = deferredQuery.trim().toLowerCase()

    return (periodRanking.data?.repositories ?? []).filter((repository) => {
      const matchesCategory = category === 'all' || repository.categories.includes(category)
      const matchesQuery = !normalizedQuery || [
        repository.fullName,
        repository.description,
        repository.introduction ?? '',
        repository.language ?? '',
        ...repository.topics
      ].some((value) => value.toLowerCase().includes(normalizedQuery))

      return matchesCategory && matchesQuery
    })
  }, [category, deferredQuery, periodRanking.data])
  const newCount = useMemo(() => (data?.repositories ?? []).filter(({ research }) => research.chart?.days === 1).length, [data])
  const hasEase = useMemo(() => (data?.repositories ?? []).some(({ research }) => research.ease), [data])

  if (loading) return <PageState type="loading" />
  if (error || !data) return <PageState type="error" message={error ?? undefined} />

  return (
    <div className="app-shell">
      <Header generatedAt={data.generatedAt} />
      <main>
        <HeroSummary document={data} />
        <section className="ranking-section" id="ranking" aria-labelledby="ranking-title">
          <div className="section-heading container">
            <h2 id="ranking-title">
              {date ? `${date} 排行` : view === 'today' ? '今日排行' : view === 'week' ? '7 日排行' : '30 日排行'}
            </h2>
            <p>
              {date
                ? '這是當日最後一次更新的榜單。'
                : view === 'today'
                  ? '排名來自 star 增長和開發活動。'
                  : `按 ${view === 'week' ? 7 : 30} 日新增 stars 排名：絕對增長佔六成，相對期初規模的增幅佔四成。`}
              {date && <button className="back-today" type="button" onClick={() => setDate(null)}>返回今日</button>}
            </p>
            <div className="heading-controls">
              {view === 'today' && <DateNav dates={dates} date={date} onDateChange={setDate} />}
              {!date && <PeriodTabs view={view} onViewChange={setView} />}
            </div>
          </div>
          <FilterBar
            category={category}
            onCategoryChange={setCategory}
            {...(hasEase && view === 'today' ? { ease, onEaseChange: setEase } : {})}
            {...(view === 'today' ? { newCount, newOnly, onNewOnlyChange: setNewOnly } : {})}
            query={query}
            onQueryChange={setQuery}
            resultCount={view === 'today' ? filteredRepositories.length : filteredPeriod.length}
          />
          <div className={switching ? 'container rankings-layout is-switching' : 'container rankings-layout'} aria-busy={switching}>
            {view === 'today' ? (
              filteredRepositories.length > 0 ? (
                <>
                  <Podium repositories={filteredRepositories.slice(0, 3)} />
                  <RankingList repositories={filteredRepositories.slice(3)} />
                </>
              ) : (
                <PageState type="empty" />
              )
            ) : periodRanking.loading ? (
              <p className="period-note">正在讀取排行…</p>
            ) : periodRanking.unavailable ? (
              <p className="period-note">這個時段的排行會在下一次更新後提供。</p>
            ) : filteredPeriod.length > 0 ? (
              <PeriodList period={view} repositories={filteredPeriod} />
            ) : (
              <PageState type="empty" />
            )}
            {view === 'today' && !date && <ExcludedNote excluded={data.excluded ?? []} />}
            {date && hidden.size > 0 && (
              <p className="period-note">這一日有 {hidden.size} 個項目因疑似刷星而隱藏。</p>
            )}
          </div>
        </section>
        <Methodology status={data.status} historyDays={data.stats.historyDays} />
      </main>
      <footer className="site-footer container">
        <p>星勢只使用 GitHub 公開資料，與 GitHub 並無關聯。熱門度不是安全或品質保證。</p>
        <a href={`${import.meta.env.BASE_URL}data/feed.xml`}>訂閱新上榜（Atom）</a>
        <a href="https://github.com" target="_blank" rel="noreferrer">資料來源 GitHub</a>
      </footer>
    </div>
  )
}
