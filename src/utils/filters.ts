import { easeLevels, repositoryCategories, type EaseLevel, type RepositoryCategory } from '../domain/repository'
import type { ChartView } from '../components/PeriodTabs'

// Keeps the chart view and filters in the address, so a filtered chart survives a reload and can
// be shared as a link. Only values that differ from the defaults are written.

export interface Filters {
  view: ChartView
  category: RepositoryCategory | 'all'
  ease: EaseLevel | 'all'
  newOnly: boolean
  query: string
}

const MAX_QUERY = 100

export function parseFilters(search: string): Filters {
  const params = new URLSearchParams(search)
  const view = params.get('view')
  const category = params.get('category') as RepositoryCategory | null
  const ease = params.get('ease') as EaseLevel | null
  return {
    view: view === 'week' || view === 'month' ? view : 'today',
    category: category && repositoryCategories.includes(category) ? category : 'all',
    ease: ease && easeLevels.includes(ease) ? ease : 'all',
    newOnly: params.get('new') === '1',
    query: (params.get('q') ?? '').slice(0, MAX_QUERY)
  }
}

/** The query string for these filters. Parameters that belong to someone else, such as utm_source, are kept. */
export function filtersToSearch(currentSearch: string, filters: Filters): string {
  const params = new URLSearchParams(currentSearch)
  const set = (name: string, value: string | null) => value ? params.set(name, value) : params.delete(name)
  set('view', filters.view === 'today' ? null : filters.view)
  set('category', filters.category === 'all' ? null : filters.category)
  set('ease', filters.ease === 'all' ? null : filters.ease)
  set('new', filters.newOnly ? '1' : null)
  set('q', filters.query.trim().slice(0, MAX_QUERY) || null)
  const search = params.toString()
  return search ? `?${search}` : ''
}
