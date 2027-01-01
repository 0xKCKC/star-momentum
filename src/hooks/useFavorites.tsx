import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react'

// Favorites live only in this browser. Each one keeps its name, link and introduction, because a
// saved repository soon leaves the chart and its data is then no longer loaded.

export interface Favorite {
  id: number
  fullName: string
  url: string
  text: string
}

interface FavoritesValue {
  favorites: Favorite[]
  ids: Set<number>
  toggle: (favorite: Favorite) => void
}

const STORAGE_KEY = 'favorites'
const FavoritesContext = createContext<FavoritesValue>({ favorites: [], ids: new Set(), toggle: () => undefined })

function isFavorite(value: unknown): value is Favorite {
  const item = value as Favorite | null
  return typeof item === 'object' && item !== null && typeof item.id === 'number' &&
    typeof item.fullName === 'string' && typeof item.text === 'string' &&
    typeof item.url === 'string' && item.url.startsWith('https://github.com/')
}

function read(): Favorite[] {
  try {
    const stored: unknown = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? '[]')
    return Array.isArray(stored) ? stored.filter(isFavorite) : []
  } catch {
    return []
  }
}

export function FavoritesProvider({ children }: { children: ReactNode }) {
  const [favorites, setFavorites] = useState(read)

  useEffect(() => {
    // Another tab changed the list (key is null when storage was cleared).
    const onStorage = (event: StorageEvent) => {
      if (event.key === STORAGE_KEY || event.key === null) setFavorites(read())
    }
    window.addEventListener('storage', onStorage)
    return () => window.removeEventListener('storage', onStorage)
  }, [])

  const toggle = useCallback((favorite: Favorite) => {
    setFavorites((current) => {
      const next = current.some(({ id }) => id === favorite.id)
        ? current.filter(({ id }) => id !== favorite.id)
        : [favorite, ...current]
      try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(next))
      } catch {
        // Storage is blocked or full: the list still works until the page closes.
      }
      return next
    })
  }, [])

  const value = useMemo(() => ({ favorites, ids: new Set(favorites.map(({ id }) => id)), toggle }), [favorites, toggle])
  return <FavoritesContext.Provider value={value}>{children}</FavoritesContext.Provider>
}

export function useFavorites(): FavoritesValue {
  return useContext(FavoritesContext)
}
