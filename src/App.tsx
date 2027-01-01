import { useDeferredValue, useEffect, useMemo, useState } from 'react'
import { useFavorites } from './hooks/useFavorites'
import { usePeriodRanking } from './hooks/usePeriodRanking'
import { useRankingData } from './hooks/useRankingData'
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
import { SavedElsewhere } from './components/SavedElsewhere'
import { filtersToSearch, parseFilters } from './utils/filters'

export function App() {
  const { data, loading, error } = useRankingData()
  const [initial] = useState(() => parseFilters(window.location.search))
  const [category, setCategory] = useState(initial.category)
  const [selectedEase, setEase] = useState(initial.ease)
  const [query, setQuery] = useState(initial.query)
  const [newOnly, setNewOnly] = useState(initial.newOnly)
  const [view, setView] = useState<ChartView>(initial.view)
  const [favoritesSelected, setFavoritesOnly] = useState(false)
  const { favorites, ids: favoriteIds } = useFavorites()
  // Removing the last favorite also hides the toggle, so the filter must not stay on.
  const favoritesOnly = favoritesSelected && favorites.length > 0
  const periodRanking = usePeriodRanking(view === 'today' ? null : view)

  const deferredQuery = useDeferredValue(query)
  const hasEase = useMemo(() => (data?.repositories ?? []).some(({ research }) => research.ease), [data])
  // A shared link may ask for an ease level on a day without labels; that must not empty the chart.
  const ease = hasEase ? selectedEase : 'all'

  useEffect(() => {
    const { pathname, search, hash } = window.location
    const next = filtersToSearch(search, { view, category, ease: selectedEase, newOnly, query: deferredQuery })
    if (next === search) return
    try {
      window.history.replaceState(window.history.state, '', `${pathname}${next}${hash}`)
    } catch {
      // Safari limits how often the address may change; the filters still work without it.
    }
  }, [view, category, selectedEase, newOnly, deferredQuery])

  const resetFilters = () => {
    setCategory('all')
    setEase('all')
    setNewOnly(false)
    setFavoritesOnly(false)
    setQuery('')
  }

  const searchIndex = useMemo(() => (data?.repositories ?? []).map((repository) => ({
    repository,
    searchFields: [
      repository.fullName,
      repository.description,
      repository.research.introduction?.text ?? '',
      repository.language ?? '',
      ...repository.topics
    ].map((value) => value.toLowerCase())
  })), [data])

  const filteredRepositories = useMemo(() => {
    const normalizedQuery = deferredQuery.trim().toLowerCase()

    return searchIndex
      .filter(({ repository, searchFields }) => {
        const matchesCategory = category === 'all' || repository.categories.includes(category)
        const matchesEase = ease === 'all' || repository.research.ease?.level === ease
        const matchesNew = !newOnly || repository.research.chart?.days === 1
        const matchesQuery = !normalizedQuery || searchFields.some((value) => value.includes(normalizedQuery))

        const matchesFavorites = !favoritesOnly || favoriteIds.has(repository.id)

        return matchesCategory && matchesEase && matchesNew && matchesFavorites && matchesQuery
      })
      .map(({ repository }) => repository)
  }, [category, ease, newOnly, favoritesOnly, favoriteIds, deferredQuery, searchIndex])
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

      return matchesCategory && matchesQuery && (!favoritesOnly || favoriteIds.has(repository.id))
    })
  }, [category, favoritesOnly, favoriteIds, deferredQuery, periodRanking.data])
  // Favorites missing from the chart being shown. Only the search applies to them: their saved
  // copy has no category or ease label, so they are left out while those filters are on.
  const savedElsewhere = useMemo(() => {
    if (!favoritesOnly || category !== 'all' || (view === 'today' && (ease !== 'all' || newOnly))) return []
    const shown = view === 'today' ? data?.repositories : periodRanking.data?.repositories
    if (!shown) return []
    const charted = new Set(shown.map(({ id }) => id))
    const normalizedQuery = deferredQuery.trim().toLowerCase()
    return favorites.filter((favorite) => !charted.has(favorite.id) &&
      `${favorite.fullName} ${favorite.text}`.toLowerCase().includes(normalizedQuery))
  }, [favoritesOnly, favorites, category, ease, newOnly, view, data, periodRanking.data, deferredQuery])
  const newCount = useMemo(() => (data?.repositories ?? []).filter(({ research }) => research.chart?.days === 1).length, [data])

  if (loading) return <PageState type="loading" />
  if (error || !data) return <PageState type="error" message={error ?? undefined} />

  return (
    <div className="app-shell">
      <Header generatedAt={data.generatedAt} />
      <main>
        <HeroSummary document={data} />
        <section className="ranking-section" id="ranking" aria-labelledby="ranking-title">
          <div className="section-heading container">
            <h2 id="ranking-title">{view === 'today' ? '今日排行' : view === 'week' ? '7 日排行' : '30 日排行'}</h2>
            <p>
              {view === 'today'
                ? '排名來自 star 增長和開發活動。'
                : `按 ${view === 'week' ? 7 : 30} 日新增 stars 排名：絕對增長佔六成，相對期初規模的增幅佔四成。`}
            </p>
            <PeriodTabs view={view} onViewChange={setView} />
          </div>
          <FilterBar
            category={category}
            onCategoryChange={setCategory}
            {...(hasEase && view === 'today' ? { ease, onEaseChange: setEase } : {})}
            {...(view === 'today' ? { newCount, newOnly, onNewOnlyChange: setNewOnly } : {})}
            favoriteCount={favorites.length}
            favoritesOnly={favoritesOnly}
            onFavoritesOnlyChange={setFavoritesOnly}
            query={query}
            onQueryChange={setQuery}
            resultCount={(view === 'today' ? filteredRepositories.length : filteredPeriod.length) + savedElsewhere.length}
          />
          <div className="container rankings-layout">
            {view === 'today' ? (
              filteredRepositories.length > 0 ? (
                <>
                  <Podium repositories={filteredRepositories.slice(0, 3)} />
                  <RankingList repositories={filteredRepositories.slice(3)} />
                </>
              ) : savedElsewhere.length === 0 && (
                <PageState type="empty" onReset={resetFilters} />
              )
            ) : periodRanking.loading ? (
              <p className="period-note">正在讀取排行…</p>
            ) : periodRanking.unavailable ? (
              <p className="period-note">這個時段的排行會在下一次更新後提供。</p>
            ) : filteredPeriod.length > 0 ? (
              <PeriodList period={view} repositories={filteredPeriod} />
            ) : savedElsewhere.length === 0 && (
              <PageState type="empty" onReset={resetFilters} />
            )}
            <SavedElsewhere favorites={savedElsewhere} />
            {view === 'today' && <ExcludedNote excluded={data.excluded ?? []} />}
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
