import { useQuery } from '@tanstack/react-query'
import { useEffect, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Link, useSearchParams } from 'react-router'
import { z } from 'zod'
import { Button, EmptyState, ErrorBox, Input, Spinner } from '../../../shared/ui/index.js'
import { bookQuery, booksQuery } from '../../catalog/api.js'
import { BookCover } from '../../catalog/components/BookCard.jsx'
import { Pagination } from '../../catalog/components/Pagination.jsx'
import { useDebouncedValue } from '../../catalog/hooks/useDebouncedValue.js'
import { ConfirmDialog } from '../components/ConfirmDialog.jsx'

const PAGE_SIZE = 6
const searchSchema = z.string().trim().normalize('NFC').max(100, 'catalog:validation.search')
const pageSchema = z.string().regex(/^\d+$/).transform(Number).pipe(z.int().positive()).catch(1)
const linkClass = 'rounded px-2 py-2 font-medium text-indigo-700 hover:underline'

function BookRow({ book, onDelete }) {
  const { t, i18n } = useTranslation('admin-books')
  // Only the public detail response contains updatedAt.
  const detail = useQuery({ ...bookQuery(String(book.id)), staleTime: 30000 })
  return (
    <tr className="border-t border-slate-200">
      <th scope="row" className="p-3 text-left">
        <div className="flex min-w-48 items-center gap-3">
          <BookCover
            title={book.title}
            coverUrl={book.coverUrl}
            className="w-10 shrink-0 rounded"
          />
          <span className="break-words">{book.title}</span>
        </div>
      </th>
      <td className="p-3">{book.author}</td>
      <td className="p-3">
        {book.genres.length
          ? new Intl.ListFormat(i18n.language).format(book.genres.map((g) => g.name))
          : t('books.noGenres')}
      </td>
      <td className="p-3 tabular-nums">
        {new Intl.NumberFormat(i18n.language).format(book.chapterCount)}
      </td>
      <td className="p-3">
        {detail.isPending ? (
          <Spinner size="sm" />
        ) : detail.isError ? (
          <ErrorBox error={detail.error} onRetry={detail.refetch} />
        ) : (
          <time dateTime={detail.data.updatedAt}>
            {new Intl.DateTimeFormat(i18n.language).format(new Date(detail.data.updatedAt))}
          </time>
        )}
      </td>
      <td className="p-3">
        <div className="flex items-center gap-1">
          <Link className={linkClass} to={'/books/' + book.id}>
            {t('actions.view')}
          </Link>
          <Link className={linkClass} to={'/admin/books/' + book.id}>
            {t('actions.edit')}
          </Link>
          <Button
            variant="ghost"
            className="text-red-700"
            onClick={(event) => onDelete({ ...book, trigger: event.currentTarget })}
          >
            {t('actions.delete')}
          </Button>
        </div>
      </td>
    </tr>
  )
}

export function AdminBooksPage() {
  const { t } = useTranslation('admin-books')
  const [params, setParams] = useSearchParams()
  const search = searchSchema.catch('').parse(params.get('search') ?? '')
  const page = pageSchema.parse(params.get('page'))
  const [draft, setDraft] = useState({ source: search, text: search, composing: false })
  if (draft.source !== search) setDraft({ source: search, text: search, composing: false })
  const debounced = useDebouncedValue(draft, 400)
  const inputRef = useRef(null)
  const [deleting, setDeleting] = useState(null)
  const books = useQuery(
    booksQuery({ ...(search && { search }), sort: 'newest', page, limit: PAGE_SIZE }),
  )
  const pages = books.data ? Math.max(1, Math.ceil(books.data.total / PAGE_SIZE)) : null

  useEffect(() => {
    if (draft !== debounced || draft.composing || draft.source !== search) return
    const parsed = searchSchema.safeParse(draft.text)
    if (!parsed.success || parsed.data === search) return
    const next = new URLSearchParams(params)
    if (parsed.data) next.set('search', parsed.data)
    else next.delete('search')
    next.delete('page')
    setParams(next)
  }, [draft, debounced, params, search, setParams])

  useEffect(() => {
    if (pages === null || page <= pages) return
    const next = new URLSearchParams(params)
    if (pages === 1) next.delete('page')
    else next.set('page', pages)
    setParams(next, { replace: true })
  }, [page, pages, params, setParams])

  function changePage(n) {
    const next = new URLSearchParams(params)
    if (n === 1) next.delete('page')
    else next.set('page', n)
    setParams(next)
  }

  return (
    <section className="min-w-0 space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 tabIndex={-1} className="text-3xl font-semibold tracking-tight">
          {t('books.heading')}
        </h1>
        <Link
          className="rounded-lg bg-indigo-600 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-700"
          to="/admin/books/new"
        >
          {t('books.add')}
        </Link>
      </div>
      <div className="flex max-w-lg items-end gap-2">
        <div className="min-w-0 flex-1">
          <Input
            id="admin-search"
            type="search"
            ref={inputRef}
            label={t('catalog:filters.search')}
            placeholder={t('catalog:filters.searchPlaceholder')}
            maxLength={100}
            value={draft.text}
            onCompositionStart={() => setDraft((prev) => ({ ...prev, composing: true }))}
            onCompositionEnd={(e) =>
              setDraft({ source: search, text: e.currentTarget.value, composing: false })
            }
            onChange={(e) => {
              const text = e.target.value
              setDraft((prev) => ({ ...prev, text }))
            }}
          />
        </div>
        <Button
          variant="secondary"
          disabled={!draft.text}
          aria-label={t('catalog:filters.clearSearch')}
          onClick={() => {
            setDraft({ source: '', text: '', composing: false })
            const next = new URLSearchParams(params)
            next.delete('search')
            next.delete('page')
            setParams(next)
            inputRef.current?.focus()
          }}
        >
          {t('catalog:filters.clear')}
        </Button>
      </div>
      {books.isPending ? (
        <Spinner />
      ) : books.isError ? (
        <ErrorBox error={books.error} onRetry={books.refetch} />
      ) : books.data.items.length === 0 ? (
        <EmptyState title={t(search ? 'catalog:empty.noMatch' : 'catalog:empty.noBooks')} />
      ) : (
        <>
          <div
            className="overflow-x-auto rounded-xl border border-slate-200 bg-white"
            role="region"
            aria-label={t('books.heading')}
            tabIndex={0}
          >
            <table className="w-full text-left text-sm">
              <thead className="bg-slate-100 text-slate-700">
                <tr>
                  {['title', 'author', 'genres', 'chapters', 'updated', 'actions'].map((field) => (
                    <th key={field} scope="col" className="p-3 font-medium">
                      {t('fields.' + field)}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {books.data.items.map((book) => (
                  <BookRow key={book.id} book={book} onDelete={setDeleting} />
                ))}
              </tbody>
            </table>
          </div>
          <Pagination page={page} pageCount={pages} onPageChange={changePage} />
        </>
      )}
      {deleting && (
        <ConfirmDialog
          trigger={deleting.trigger}
          title={t('confirm.bookTitle', { name: deleting.title })}
          description={t('confirm.bookEffect')}
          path={'/admin/books/' + deleting.id}
          notice="notice.bookDeleted"
          onClose={() => setDeleting(null)}
          onDeleted={() => setDeleting(null)}
        />
      )}
    </section>
  )
}
