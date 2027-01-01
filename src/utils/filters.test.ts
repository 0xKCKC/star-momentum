import { describe, expect, it } from 'vitest'
import { filtersToSearch, parseFilters } from './filters'

const defaults = { view: 'today', category: 'all', ease: 'all', newOnly: false, query: '' } as const

describe('filters in the address', () => {
  it('round-trips and leaves defaults out', () => {
    const filters = { view: 'week', category: 'ai', ease: 'ready', newOnly: true, query: '去 廣告&x' } as const
    expect(parseFilters(filtersToSearch('', filters))).toEqual(filters)
    expect(filtersToSearch('?view=week&q=x', defaults)).toBe('')
  })

  it('ignores unknown values and keeps unrelated parameters', () => {
    expect(parseFilters('?view=year&category=toString&ease=easy&new=yes')).toEqual(defaults)
    expect(filtersToSearch('?utm_source=x', { ...defaults, category: 'games' })).toBe('?utm_source=x&category=games')
  })
})
