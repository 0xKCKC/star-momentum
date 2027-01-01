import { ArrowSquareOut } from '@phosphor-icons/react'
import type { Favorite } from '../hooks/useFavorites'
import { FavoriteButton } from './FavoriteButton'

/** Favorites that are not on the chart being shown, from the copy saved in this browser. */
export function SavedElsewhere({ favorites }: { favorites: Favorite[] }) {
  if (favorites.length === 0) return null
  return (
    <section className="saved-elsewhere" aria-labelledby="saved-elsewhere-title">
      <h3 id="saved-elsewhere-title">不在這張榜上的收藏</h3>
      <ul>
        {favorites.map((favorite) => (
          <li key={favorite.id}>
            <div>
              <a href={favorite.url} target="_blank" rel="noreferrer">
                {favorite.fullName}<ArrowSquareOut size={16} aria-hidden="true" />
              </a>
              {favorite.text && <p>{favorite.text}</p>}
            </div>
            <FavoriteButton favorite={favorite} />
          </li>
        ))}
      </ul>
    </section>
  )
}
