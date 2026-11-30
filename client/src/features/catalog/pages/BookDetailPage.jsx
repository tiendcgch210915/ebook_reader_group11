import { useQuery } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import { Link, useParams } from 'react-router'
import { getErrorMessage } from '../../../shared/i18n/getErrorMessage.js'
import { Button, EmptyState, ErrorBox, Spinner } from '../../../shared/ui/index.js'
import { ShelfButton } from '../../library/components/ShelfButton.jsx'
import { bookQuery } from '../api.js'
import { BookCover } from '../components/BookCard.jsx'

function displayLanguage(code, locale) {
  try {
    return new Intl.DisplayNames(locale, { type: 'language' }).of(code)
  } catch {
    return code
  }
}

export function BookDetailPage() {
  const { id } = useParams()
  const { t, i18n } = useTranslation('catalog')
  const query = useQuery({
    ...bookQuery(id),
    retry: (attempt, error) => attempt < 1 && (error.status === 0 || error.status >= 500),
  })

  if (query.isPending) {
    return (
      <div className="flex justify-center py-12">
        <Spinner />
      </div>
    )
  }

  if (query.error?.status === 404) {
    return (
      <EmptyState
        title={t('detail.notFound')}
        description={getErrorMessage(query.error)}
        action={
          <Link to="/" className="text-sm font-medium text-indigo-700 hover:underline">
            {t('common:ui.home')}
          </Link>
        }
      />
    )
  }

  if (query.isError) return <ErrorBox error={query.error} onRetry={() => query.refetch()} />

  const { data: book } = query
  const hasChapters = book.chapters.length > 0
  const formatter = new Intl.NumberFormat(i18n.language)

  return (
    <article className="space-y-8">
      <div className="grid items-start gap-6 sm:grid-cols-[minmax(0,14rem)_minmax(0,1fr)] sm:gap-8">
        <BookCover
          coverUrl={book.coverUrl}
          title={book.title}
          className="w-full max-w-56 rounded-xl shadow-sm ring-1 ring-slate-900/10"
        />
        <div className="min-w-0 space-y-4">
          <div className="space-y-1">
            <h1 className="text-3xl leading-tight font-semibold tracking-tight break-words text-slate-950">
              {book.title}
            </h1>
            <p className="text-lg break-words text-slate-600">{book.author}</p>
          </div>
          <dl className="flex flex-wrap gap-x-2 text-sm text-slate-600">
            <dt className="font-medium text-slate-800">{t('detail.language')}</dt>
            <dd className="break-all">{displayLanguage(book.language, i18n.language)}</dd>
          </dl>
          {book.genres.length > 0 && (
            <ul aria-label={t('filters.genres')} className="flex flex-wrap gap-2">
              {book.genres.map(({ id, name }) => (
                <li
                  key={id}
                  className="max-w-full rounded-md bg-slate-200/75 px-2 py-1 text-xs break-words text-slate-700"
                >
                  {name}
                </li>
              ))}
            </ul>
          )}
          <div className="flex flex-wrap gap-2">
            {hasChapters ? (
              <Link
                to={`/read/${book.id}`}
                className="inline-flex min-h-10 items-center justify-center rounded-lg bg-indigo-600 px-4 py-2 text-sm font-medium text-white transition hover:bg-indigo-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-700"
              >
                {t('detail.read')}
              </Link>
            ) : (
              <Button disabled aria-describedby="catalog-no-chapters">
                {t('detail.read')}
              </Button>
            )}
            <ShelfButton bookId={book.id} />
          </div>
          {book.description && (
            <p className="text-sm leading-7 wrap-break-word whitespace-pre-line text-slate-700">
              {book.description}
            </p>
          )}
        </div>
      </div>

      <section aria-labelledby="catalog-chapters" className="space-y-3">
        <h2 id="catalog-chapters" className="text-xl font-semibold text-slate-950">
          {t('detail.chapters')}
        </h2>
        {hasChapters ? (
          <ol className="divide-y divide-slate-200 overflow-hidden rounded-xl border border-slate-200 bg-white">
            {book.chapters.map(({ id, chapterNo, title }) => (
              <li key={id}>
                <Link
                  to={`/read/${book.id}/${chapterNo}`}
                  className="block px-4 py-3 text-sm font-medium break-words text-slate-800 hover:bg-indigo-50 hover:text-indigo-800 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-indigo-600"
                >
                  {t('chapterLabel', { n: formatter.format(chapterNo), title })}
                </Link>
              </li>
            ))}
          </ol>
        ) : (
          <p id="catalog-no-chapters" className="text-sm text-slate-600">
            {t('detail.noChapters')}
          </p>
        )}
      </section>
    </article>
  )
}
