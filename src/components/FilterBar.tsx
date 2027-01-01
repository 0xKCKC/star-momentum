import { MagnifyingGlass } from '@phosphor-icons/react'
import { categoryLabels, easeLabels, easeLevels, repositoryCategories, type EaseLevel, type RepositoryCategory } from '../domain/repository'

interface FilterBarProps {
  category: RepositoryCategory | 'all'
  onCategoryChange: (category: RepositoryCategory | 'all') => void
  ease?: EaseLevel | 'all'
  onEaseChange?: (ease: EaseLevel | 'all') => void
  /** Repositories on the chart for the first time today; the toggle is hidden when there are none. */
  newCount?: number
  newOnly?: boolean
  onNewOnlyChange?: (newOnly: boolean) => void
  /** Saved repositories; the toggle is hidden when there are none. */
  favoriteCount?: number
  favoritesOnly?: boolean
  onFavoritesOnlyChange?: (favoritesOnly: boolean) => void
  query: string
  onQueryChange: (query: string) => void
  resultCount: number
}

const categories: Array<RepositoryCategory | 'all'> = ['all', ...repositoryCategories]
const eases: Array<EaseLevel | 'all'> = ['all', ...easeLevels]

export function FilterBar({
  category,
  onCategoryChange,
  ease = 'all',
  onEaseChange,
  newCount = 0,
  newOnly = false,
  onNewOnlyChange,
  favoriteCount = 0,
  favoritesOnly = false,
  onFavoritesOnlyChange,
  query,
  onQueryChange,
  resultCount
}: FilterBarProps) {
  const showNewToggle = Boolean(onNewOnlyChange) && (newCount > 0 || newOnly)
  const showFavoritesToggle = Boolean(onFavoritesOnlyChange) && favoriteCount > 0

  return (
    <div className="filter-shell">
      <div className="container filter-row">
        <div className="category-tabs" role="group" aria-label="項目分類">
          {categories.map((item) => (
            <button
              className={item === category ? 'category-tab is-active' : 'category-tab'}
              key={item}
              onClick={() => onCategoryChange(item)}
              type="button"
            >
              {item === 'all' ? '全部' : categoryLabels[item]}
            </button>
          ))}
        </div>
        <label className="search-field">
          <MagnifyingGlass size={18} aria-hidden="true" />
          <span className="sr-only">搜尋 repository</span>
          <input
            type="search"
            value={query}
            onChange={(event) => onQueryChange(event.target.value)}
            placeholder="搜尋 repo、語言或 topic"
          />
          <span className="result-count">{resultCount}</span>
        </label>
      </div>
      {(onEaseChange || showNewToggle || showFavoritesToggle) && (
        <div className="container ease-row">
          {showFavoritesToggle && (
            <button
              className={favoritesOnly ? 'ease-tab new-toggle is-active' : 'ease-tab new-toggle'}
              onClick={() => onFavoritesOnlyChange!(!favoritesOnly)}
              type="button"
              aria-pressed={favoritesOnly}
              title="只看你收藏的項目"
            >
              收藏 {favoriteCount}
            </button>
          )}
          {showNewToggle && (
            <button
              className={newOnly ? 'ease-tab new-toggle is-active' : 'ease-tab new-toggle'}
              onClick={() => onNewOnlyChange!(!newOnly)}
              type="button"
              aria-pressed={newOnly}
              title="只看今日首次上榜的項目"
            >
              新上榜 {newCount}
            </button>
          )}
          {onEaseChange && (
            <div className="ease-group" role="group" aria-label="上手難度">
              <span className="ease-row-label">上手難度</span>
              {eases.map((item) => (
                <button
                  className={item === ease ? 'ease-tab is-active' : 'ease-tab'}
                  key={item}
                  onClick={() => onEaseChange(item)}
                  type="button"
                  aria-pressed={item === ease}
                >
                  {item === 'all' ? '不限' : easeLabels[item]}
                </button>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  )
}
