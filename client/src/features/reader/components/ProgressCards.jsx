import { useQuery } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import { Link } from 'react-router'

import { ErrorBox } from '../../../shared/ui/index.js'
import { BookCover } from '../../catalog/components/BookCard.jsx'
import { progressListQuery } from '../api.js'
import { ReaderSkeleton } from './ReaderSkeleton.jsx'

function relativeTime(timestamp, locale) {
  const seconds = (new Date(timestamp).getTime() - Date.now()) / 1000
  const formatter = new Intl.RelativeTimeFormat(locale, { numeric: 'auto' })
  for (const [unit, size] of [
    ['year', 31536000],
    ['month', 2592000],
    ['day', 86400],
    ['hour', 3600],
    ['minute', 60],
  ]) {
    if (Math.abs(seconds) >= size) return formatter.format(Math.trunc(seconds / size), unit)
  }
  return formatter.format(Math.trunc(seconds), 'second')
}

export default function ProgressCards({ userId }) {
  const { t, i18n } = useTranslation('reader')
  const progress = useQuery(progressListQuery(userId))
  if (progress.isPending) return <ReaderSkeleton />
  if (progress.isError) return <ErrorBox error={progress.error} onRetry={progress.refetch} />
  if (!progress.data.items.length) return null
  const number = new Intl.NumberFormat(i18n.language)
  return (
    <section aria-labelledby="continue-reading" className="space-y-3">
      <h2 id="continue-reading" className="text-xl font-semibold text-slate-950">
        {t('continueReading')}
      </h2>
      <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {progress.data.items.map(({ book, chapter, updatedAt }) => (
          <li key={book.id}>
            <Link
              to={`/read/${book.id}/${chapter.chapterNo}`}
              className="group flex h-full gap-3 rounded-lg border border-slate-200 bg-white p-3 hover:border-indigo-300 focus-visible:outline-2 focus-visible:outline-indigo-600"
            >
              <BookCover
                title={book.title}
                coverUrl={book.coverUrl}
                className="w-16 shrink-0 self-start rounded"
              />
              <div className="flex min-w-0 flex-col items-start gap-1 text-sm">
                <h3 className="leading-snug font-semibold break-words text-slate-950">
                  {book.title}
                </h3>
                <p className="text-slate-700">
                  {t('chapterLabel', { n: number.format(chapter.chapterNo), title: chapter.title })}
                </p>
                <time dateTime={updatedAt} className="text-xs text-slate-600">
                  {relativeTime(updatedAt, i18n.language)}
                </time>
                <span className="mt-auto pt-1 font-medium text-indigo-700 group-hover:underline">
                  {t('continue')}
                </span>
              </div>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  )
}
