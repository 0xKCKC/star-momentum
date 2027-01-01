import { BookmarkSimple } from '@phosphor-icons/react'
import { useFavorites, type Favorite } from '../hooks/useFavorites'

export function FavoriteButton({ favorite }: { favorite: Favorite }) {
  const { ids, toggle } = useFavorites()
  const saved = ids.has(favorite.id)
  return (
    <button
      className={saved ? 'favorite-button is-saved' : 'favorite-button'}
      type="button"
      aria-pressed={saved}
      aria-label={`收藏 ${favorite.fullName}`}
      title={saved ? '取消收藏' : '收藏（只存在這個瀏覽器）'}
      onClick={() => toggle(favorite)}
    >
      <BookmarkSimple size={20} weight={saved ? 'fill' : 'regular'} aria-hidden="true" />
    </button>
  )
}
