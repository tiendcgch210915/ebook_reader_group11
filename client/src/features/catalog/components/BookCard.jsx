import { useState } from 'react'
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

export function BookCard({ book }) {
  const { t, i18n } = useTranslation('catalog')
  const { id, coverUrl, title, author, genres, chapterCount } = book

  return (
    <Link
      to={`/books/${id}`}
      className="group flex h-full min-w-0 flex-col gap-3 rounded-lg outline-offset-4 focus-visible:outline-2 focus-visible:outline-indigo-600"
    >
      <BookCover
        coverUrl={coverUrl}
        title={title}
        loading="lazy"
        className="rounded-lg shadow-sm ring-1 ring-slate-900/10 transition-shadow group-hover:shadow-md"
      />
      <div className="flex flex-1 flex-col gap-1">
        <h2 className="line-clamp-2 text-sm leading-snug font-semibold break-words text-slate-900 group-hover:text-indigo-700 sm:text-base">
          {title}
        </h2>
        <p className="text-sm break-words text-slate-600">{author}</p>
        {genres.length > 0 && (
          <ul className="mt-1 flex flex-wrap gap-1">
            {genres.map((genre) => (
              <li
                key={genre.id}
                className="max-w-full rounded-md bg-slate-200/75 px-2 py-0.5 text-xs break-words text-slate-700"
              >
                {genre.name}
              </li>
            ))}
          </ul>
        )}
        <p className="mt-auto pt-1 text-xs text-slate-600">
          {t('chapterCount', {
            count: chapterCount,
            n: new Intl.NumberFormat(i18n.language).format(chapterCount),
          })}
        </p>
      </div>
    </Link>
  )
}
