import { ArrowSquareOut } from '@phosphor-icons/react'
import { useState } from 'react'
import type { RankedRepository } from '../domain/repository'
import { FavoriteButton } from './FavoriteButton'

interface RepositoryHeaderProps {
  repository: Pick<RankedRepository, 'id' | 'description' | 'owner' | 'ownerAvatarUrl' | 'url' | 'fullName' | 'language' | 'license'>
  introduction?: string
}

export function RepositoryHeader({ repository, introduction }: RepositoryHeaderProps) {
  const [avatarFailed, setAvatarFailed] = useState(!repository.ownerAvatarUrl)

  return (
    <div className="repository-heading">
      {avatarFailed ? (
        <span className="avatar-fallback" aria-hidden="true">{repository.owner.slice(0, 1).toUpperCase()}</span>
      ) : (
        <img
          src={repository.ownerAvatarUrl}
          width="40"
          height="40"
          alt=""
          loading="lazy"
          onError={() => setAvatarFailed(true)}
        />
      )}
      <div>
        <a href={repository.url} target="_blank" rel="noreferrer">
          {repository.fullName}
          <ArrowSquareOut size={16} aria-hidden="true" />
        </a>
        <p>{repository.language ?? '未識別語言'} {repository.license ? `/ ${repository.license}` : '/ 未標示授權'}</p>
      </div>
      <FavoriteButton
        favorite={{
          id: repository.id,
          fullName: repository.fullName,
          url: repository.url,
          text: introduction || repository.description
        }}
      />
    </div>
  )
}
