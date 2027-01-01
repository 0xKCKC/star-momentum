import { cleanup, fireEvent, render, screen, within } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { App } from './App'
import { FavoritesProvider } from './hooks/useFavorites'
import { rankedRepository } from './pipeline/test-repository'

const repositories = [1, 2, 3, 4].map((id) => {
  const repository = rankedRepository(id, `Tool number ${id}`, [id === 2 ? 'games' : 'ai'])
  repository.research.ease = { level: id === 4 ? 'ready' : 'cli', judgedAt: '' }
  return repository
})
const document = {
  schemaVersion: 1, generatedAt: '2027-01-01T00:00:00Z', dataDate: '2027-01-01', status: 'live', source: 'github-live',
  methodologyVersion: '1', stats: { candidateCount: 800, rankedCount: 4, historyDays: 100 }, repositories
}

const show = async () => {
  render(<FavoritesProvider><App /></FavoritesProvider>)
  await screen.findByRole('heading', { name: '今日排行' })
}
const names = () => screen.queryAllByRole('link', { name: /^owner\/repo\d$/ }).map((link) => link.textContent)

beforeEach(() => {
  localStorage.clear()
  window.history.replaceState(null, '', '/')
  vi.stubGlobal('fetch', vi.fn(async () => new Response(JSON.stringify(document))))
})
afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
})

describe('App filters', () => {
  it('opens a shared link filtered and writes changes back to the address', async () => {
    window.history.replaceState(null, '', '/?category=ai&ease=cli')
    await show()
    expect(names()).toEqual(['owner/repo1', 'owner/repo3'])

    fireEvent.click(screen.getByRole('button', { name: '遊戲' }))
    expect(names()).toEqual(['owner/repo2'])
    expect(window.location.search).toBe('?category=games&ease=cli')
  })

  it('clears every filter from the empty state', async () => {
    window.history.replaceState(null, '', '/?category=games&ease=ready&q=zzz')
    await show()
    fireEvent.click(screen.getByRole('button', { name: '清除所有篩選' }))
    expect(names()).toHaveLength(4)
    expect(window.location.search).toBe('')
  })
})

describe('App favorites', () => {
  it('saves a repository, filters by it, and shows the full chart again once it is removed', async () => {
    await show()
    expect(screen.queryByRole('button', { name: /^收藏 \d+$/ })).toBeNull()
    fireEvent.click(screen.getByRole('button', { name: '收藏 owner/repo3' }))
    fireEvent.click(screen.getByRole('button', { name: '收藏 1' }))
    expect(names()).toEqual(['owner/repo3'])
    expect(JSON.parse(localStorage.getItem('favorites')!)[0]).toMatchObject({ id: 3, text: 'Tool number 3' })

    fireEvent.click(screen.getByRole('button', { name: '收藏 owner/repo3' }))
    expect(names()).toHaveLength(4)
  })

  it('keeps favorites that left the chart and ignores damaged or unsafe entries', async () => {
    localStorage.setItem('favorites', JSON.stringify([
      { id: 99, fullName: 'owner/gone', url: 'https://github.com/owner/gone', text: '已跌出榜的工具' },
      { id: 98, fullName: 'owner/bad', url: 'javascript:alert(1)', text: '' },
      null
    ]))
    await show()
    fireEvent.click(screen.getByRole('button', { name: '收藏 1' }))
    const saved = screen.getByRole('region', { name: '不在這張榜上的收藏' })
    expect(within(saved).getByRole('link')).toHaveAttribute('href', 'https://github.com/owner/gone')
    expect(saved).toHaveTextContent('已跌出榜的工具')
    expect(screen.queryByText('沒有符合條件的 repo')).toBeNull()
  })
})
