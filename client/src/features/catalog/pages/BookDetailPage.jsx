import { useQuery } from '@tanstack/react-query'
import { useEffect, useRef } from 'react'
import { useTranslation } from 'react-i18next'
import { Link, useLocation, useNavigate, useParams } from 'react-router'
import { getErrorMessage } from '../../../shared/i18n/getErrorMessage.js'
import { EmptyState, ErrorBox, Spinner } from '../../../shared/ui/index.js'
import { ShelfButton } from '../../library/components/ShelfButton.jsx'
import { ReadingAction } from '../../reader/components/ReadingAction.jsx'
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
  const { state } = useLocation()
  const navigate = useNavigate()
  const heading = useRef(null)
  const query = useQuery({
    ...bookQuery(id),
    retry: (attempt, error) => attempt < 1 && (error.status === 0 || error.status >= 500),
  })
  const bookId = query.data?.id
  useEffect(() => {
    if (bookId !== undefined) {
      window.scrollTo({ top: 0, behavior: 'instant' })
      heading.current?.focus({ preventScroll: true })
    }
  }, [bookId])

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
  const description = book.description?.trim()
  const longDescription =
    description && (description.length > 420 || description.split('\n').length > 5)
  const backClass =
    'inline-flex min-h-10 items-center rounded text-sm font-medium text-indigo-700 hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-700'

  return (
    <article className="space-y-6">
      {state?.fromCatalog ? (
        <button type="button" className={backClass} onClick={() => navigate(-1)}>
          {t('detail.backToCatalog')}
        </button>
      ) : (
        <Link to="/" className={backClass}>
          {t('detail.backToCatalog')}
        </Link>
      )}
      <div className="grid grid-cols-[5rem_minmax(0,1fr)] items-start gap-4 rounded-xl border border-slate-200 bg-white p-4 sm:grid-cols-[11rem_minmax(0,1fr)] sm:grid-rows-[auto_auto_1fr] sm:gap-x-6 sm:p-6">
        <BookCover
          coverUrl={book.coverUrl}
          title={book.title}
          className="col-start-1 row-start-1 w-20 rounded-lg shadow-sm ring-1 ring-slate-900/10 sm:row-span-3 sm:w-full"
        />
        <div className="col-start-2 row-start-1 min-w-0 space-y-1">
          <h1
            ref={heading}
            tabIndex={-1}
            className="text-2xl leading-tight font-semibold tracking-tight wrap-anywhere text-slate-950 focus:outline-none sm:text-3xl"
          >
            {book.title}
          </h1>
          <p className="wrap-anywhere text-slate-600 sm:text-lg">{book.author}</p>
        </div>
        <div className="col-span-2 flex flex-wrap items-start gap-3 sm:col-span-1 sm:col-start-2">
          <ReadingAction bookId={book.id} chapters={book.chapters} unavailable={!hasChapters} />
          <ShelfButton bookId={book.id} />
        </div>
        <div className="col-span-2 min-w-0 space-y-3 sm:col-span-1 sm:col-start-2">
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
        </div>
      </div>

      {description &&
        (longDescription ? (
          <details className="rounded-xl border border-slate-200 bg-white">
            <summary className="cursor-pointer rounded-xl px-4 py-3 text-sm font-medium text-indigo-700 focus-visible:outline-2 focus-visible:outline-indigo-700">
              {t('detail.description')}
            </summary>
            <p className="px-4 pb-4 text-sm leading-7 wrap-anywhere whitespace-pre-line text-slate-700">
              {description}
            </p>
          </details>
        ) : (
          <p className="text-sm leading-7 wrap-anywhere whitespace-pre-line text-slate-700">
            {description}
          </p>
        ))}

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
