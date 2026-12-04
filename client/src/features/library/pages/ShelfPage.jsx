import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Link } from 'react-router'
import { EmptyState, ErrorBox } from '../../../shared/ui/index.js'
import { BookThumb } from '../components/BookThumb.jsx'
import { ConfirmButton } from '../components/ConfirmButton.jsx'
import { LibrarySkeleton } from '../components/LibrarySkeleton.jsx'
import { ShelfStatusSelect } from '../components/ShelfStatusSelect.jsx'
import { useRemoveFromShelf, useSetShelfStatus, useShelf } from '../hooks.js'
import { shelfStatus } from '../schemas.js'

export function ShelfPage() {
  const { t, i18n } = useTranslation('library')
  const [filter, setFilter] = useState('all')
  const shelf = useShelf()
  const save = useSetShelfStatus()
  const remove = useRemoveFromShelf()
  const busy = save.isPending || remove.isPending
  const items = shelf.data?.items ?? []
  const filtered = filter === 'all' ? items : items.filter((item) => item.status === filter)
  const number = new Intl.NumberFormat(i18n.language)

  return (
    <section className="space-y-5">
      <h1 className="text-2xl font-bold text-slate-950">{t('shelf.title')}</h1>
      {shelf.isPending ? (
        <LibrarySkeleton />
      ) : shelf.isError ? (
        <ErrorBox error={shelf.error} onRetry={shelf.refetch} />
      ) : (
        <>
          <div role="group" aria-label={t('shelf.filters')} className="flex flex-wrap gap-2">
            {['all', ...shelfStatus.options].map((status) => {
              const count =
                status === 'all'
                  ? items.length
                  : items.filter((item) => item.status === status).length
              return (
                <button
                  key={status}
                  type="button"
                  aria-pressed={filter === status}
                  disabled={busy}
                  onClick={() => setFilter(status)}
                  className="rounded-full border border-slate-300 bg-white px-3 py-1.5 text-sm font-medium text-slate-700 aria-pressed:border-indigo-600 aria-pressed:bg-indigo-50 aria-pressed:text-indigo-800 focus-visible:outline-indigo-600"
                >
                  {t(status === 'all' ? 'shelf.all' : `status.${status}`)}{' '}
                  <span className="tabular-nums">{number.format(count)}</span>
                </button>
              )
            })}
          </div>
          {!items.length ? (
            <EmptyState
              title={t('shelf.empty')}
              action={
                <Link to="/" className="text-sm font-medium text-indigo-700 underline">
                  {t('actions.browse')}
                </Link>
              }
            />
          ) : !filtered.length ? (
            <p className="text-sm text-slate-600">{t('shelf.emptyFilter')}</p>
          ) : (
            <ul className="grid gap-3 md:grid-cols-2">
              {filtered.map(({ bookId, book, status }) => (
                <li
                  key={bookId}
                  className="flex min-w-0 items-start gap-4 rounded-xl border border-slate-200 bg-white p-4"
                >
                  <BookThumb title={book.title} coverUrl={book.coverUrl} />
                  <div className="min-w-0 flex-1 space-y-3">
                    <div>
                      <h2 className="font-semibold wrap-anywhere text-slate-950">
                        <Link to={`/books/${bookId}`} className="hover:underline">
                          {book.title}
                        </Link>
                      </h2>
                      <p className="text-sm wrap-anywhere text-slate-600">{book.author}</p>
                    </div>
                    <ShelfStatusSelect
                      value={status}
                      disabled={busy}
                      onChange={(next) => save.mutate({ bookId, status: next })}
                    />
                    <div className="flex flex-wrap items-center gap-3">
                      <Link
                        to={`/read/${bookId}`}
                        className="text-sm font-medium text-indigo-700 underline underline-offset-4"
                      >
                        {t('shelf.open')}
                      </Link>
                      <ConfirmButton
                        label={t('shelf.remove')}
                        disabled={busy}
                        onConfirm={() => remove.mutate(bookId)}
                      />
                    </div>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </>
      )}
    </section>
  )
}
