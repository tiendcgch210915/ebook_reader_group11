import { useId, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Link } from 'react-router'

export function BookCover({ coverUrl, title, loading, className = '' }) {
  const [failedUrl, setFailedUrl] = useState(null)
  const hasCover = coverUrl && coverUrl !== failedUrl

  return (
    <div className={`relative aspect-[2/3] overflow-hidden bg-indigo-100 ${className}`}>
      {hasCover ? (
        <img
          src={coverUrl}
          alt=""
          loading={loading}
          width={600}
          height={900}
          className="size-full object-cover"
          onError={() => setFailedUrl(coverUrl)}
        />
      ) : (
        <span
          aria-hidden="true"
          className="grid size-full place-items-center font-serif text-5xl font-semibold text-indigo-800"
        >
          {Array.from(title.trim())[0]?.toUpperCase()}
        </span>
      )}
    </div>
  )
}

export function BookCard({ book, compact = false, state, onClick }) {
  const { t, i18n } = useTranslation('catalog')
  const { id, coverUrl, title, author, genres, chapterCount } = book
  const titleId = useId()
  const Heading = compact ? 'h4' : 'h2'

  return (
    <Link
      to={`/books/${id}`}
      state={state}
      onClick={onClick}
      aria-labelledby={titleId}
      className={`group flex h-full min-w-0 gap-3 rounded-lg outline-offset-4 focus-visible:outline-2 focus-visible:outline-indigo-600 ${compact ? 'items-start' : 'scroll-mt-36 flex-col border border-slate-200 bg-white p-2.5'}`}
    >
      <BookCover
        coverUrl={coverUrl}
        title={title}
        loading="lazy"
        className={`rounded-md ring-1 ring-slate-900/10 transition-shadow group-hover:shadow-md ${compact ? 'w-14 shrink-0' : ''}`}
      />
      <div className="flex min-w-0 flex-1 flex-col gap-1">
        <Heading
          id={titleId}
          className={`text-sm leading-snug font-semibold wrap-anywhere group-hover:underline ${compact ? '' : 'text-slate-950 sm:text-base'}`}
        >
          {title}
        </Heading>
        <p className={`text-sm wrap-anywhere ${compact ? 'text-(--ai-muted)' : 'text-slate-600'}`}>
          {author}
        </p>
        {genres.length > 0 && (
          <ul className="mt-1 flex flex-wrap gap-1">
            {genres.map((genre) => (
              <li
                key={genre.id}
                className={`max-w-full rounded-md px-2 py-0.5 text-xs wrap-anywhere ${compact ? 'border border-(--ai-rule)' : 'bg-slate-100 text-slate-700'}`}
              >
                {genre.name}
              </li>
            ))}
          </ul>
        )}
        {Number.isInteger(chapterCount) && (
          <p className={`mt-auto pt-1 text-xs ${compact ? 'text-(--ai-muted)' : 'text-slate-600'}`}>
            {t('chapterCount', {
              count: chapterCount,
              n: new Intl.NumberFormat(i18n.language).format(chapterCount),
            })}
          </p>
        )}
      </div>
    </Link>
  )
}
