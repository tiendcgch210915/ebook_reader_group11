import { keepPreviousData, useQuery } from '@tanstack/react-query'
import { useEffect, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useLocation, useNavigationType, useSearchParams } from 'react-router'
import { z } from 'zod'
import { Button, EmptyState, ErrorBox, Input, Spinner } from '../../../shared/ui/index.js'
import { ContinueReading } from '../../reader/components/ContinueReading.jsx'
import { booksQuery, genresQuery } from '../api.js'
import { BookCard } from '../components/BookCard.jsx'
import { Pagination } from '../components/Pagination.jsx'
import { useDebouncedValue } from '../hooks/useDebouncedValue.js'

const PAGE_SIZE = 6
const SORT_OPTIONS = ['newest', 'oldest', 'title_asc', 'title_desc', 'author_asc']
const DEFAULT_VIEW = { search: '', genre: '', sort: 'newest', page: 1 }
const searchSchema = z.string().trim().normalize('NFC').max(100, 'catalog:validation.search')
const viewSchema = z.object({
  search: searchSchema.catch(DEFAULT_VIEW.search),
  genre: z
    .string({ error: 'catalog:validation.genre' })
    .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, 'catalog:validation.genre')
    .catch(DEFAULT_VIEW.genre),
  sort: z.enum(SORT_OPTIONS, { error: 'catalog:validation.sort' }).catch(DEFAULT_VIEW.sort),
  page: z
    .string({ error: 'catalog:validation.page' })
    .regex(/^\d+$/, 'catalog:validation.page')
    .transform(Number)
    .pipe(z.int({ error: 'catalog:validation.page' }).min(1, 'catalog:validation.page'))
    .catch(DEFAULT_VIEW.page),
})

const gridClass = 'grid grid-cols-2 gap-x-4 gap-y-7 sm:grid-cols-3 lg:grid-cols-6'

function writeView(params, changes) {
  const next = new URLSearchParams(params)
  for (const [key, value] of Object.entries(changes)) {
    if (value === DEFAULT_VIEW[key]) next.delete(key)
    else next.set(key, value)
  }
  return next.toString()
}

function writeSearch(params, search, value) {
  const result = searchSchema.safeParse(value)
  if (!result.success || result.data === search) return null
  return writeView(params, { search: result.data, page: 1 })
}

function SearchResults({ books, hasFilters, onClearFilters }) {
  const { t } = useTranslation('catalog')

  if (books.isPending) {
    return (
      <div className={gridClass} role="status" aria-label={t('common:ui.loading')}>
        {Array.from({ length: PAGE_SIZE }, (_, index) => (
          <div key={index} aria-hidden="true" className="space-y-2 motion-safe:animate-pulse">
            <div className="aspect-[2/3] rounded-lg bg-slate-200" />
            <div className="h-3 w-4/5 rounded bg-slate-200" />
            <div className="h-3 w-1/2 rounded bg-slate-200" />
          </div>
        ))}
      </div>
    )
  }
  if (books.isError) return <ErrorBox error={books.error} onRetry={() => books.refetch()} />
  if (books.data.items.length === 0) {
    return hasFilters ? (
      <EmptyState
        title={t('empty.noMatch')}
        description={t('empty.noMatchDescription')}
        action={<Button onClick={onClearFilters}>{t('filters.clearAll')}</Button>}
      />
    ) : (
      <EmptyState title={t('empty.noBooks')} description={t('empty.noBooksDescription')} />
    )
  }

  return (
    <ul className={gridClass}>
      {books.data.items.map((book) => (
        <li key={book.id} className="min-w-0">
          <BookCard book={book} />
        </li>
      ))}
    </ul>
  )
}

export function HomePage() {
  const { t, i18n } = useTranslation('catalog')
  const [searchParams, setSearchParams] = useSearchParams()
  const { key: locationKey } = useLocation()
  const navigationType = useNavigationType()
  const searchRef = useRef(null)
  const composingRef = useRef(false)
  const view = viewSchema.parse({
    search: searchParams.get('search'),
    genre: searchParams.get('genre'),
    sort: searchParams.get('sort'),
    page: searchParams.get('page'),
  })
  const { search, genre, sort, page } = view
  const currentParams = searchParams.toString()
  const canonicalParams = writeView(searchParams, view)

  const [input, setInput] = useState(() => ({
    locationKey,
    search,
    draft: { value: search, composing: false },
  }))
  if (input.locationKey !== locationKey) {
    // Restore the URL on history navigation and retain pending typing during filter changes.
    const restore = navigationType === 'POP' || input.search !== search
    setInput({
      locationKey,
      search,
      draft: restore ? { value: search, composing: false } : input.draft,
    })
  }
  const { draft } = input
  const debouncedDraft = useDebouncedValue(draft)

  useEffect(() => {
    if (currentParams !== canonicalParams) setSearchParams(canonicalParams, { replace: true })
  }, [canonicalParams, currentParams, setSearchParams])

  useEffect(() => {
    if (debouncedDraft !== draft || draft.composing) return
    const next = writeSearch(canonicalParams, search, draft.value)
    if (next !== null) setSearchParams(next)
  }, [canonicalParams, debouncedDraft, draft, search, setSearchParams])

  const genres = useQuery({ ...genresQuery(), staleTime: 5 * 60 * 1000 })
  const books = useQuery({
    ...booksQuery({
      ...(search && { search }),
      ...(genre && { genre }),
      sort,
      page,
      limit: PAGE_SIZE,
    }),
    placeholderData: keepPreviousData,
    staleTime: 30 * 1000,
  })
  const data = books.data
  const formatter = new Intl.NumberFormat(i18n.language)
  const first = data?.items.length ? (data.page - 1) * data.limit + 1 : 0
  const last = first ? first + data.items.length - 1 : 0

  function updateView(changes) {
    const next = writeView(canonicalParams, changes)
    if (next !== currentParams) setSearchParams(next)
  }

  function changeGenre(nextGenre) {
    if (nextGenre !== genre) updateView({ genre: nextGenre, page: 1 })
  }

  function setDraft(value, composing) {
    setInput((previous) => ({ ...previous, draft: { value, composing } }))
  }

  function commitSearch(value) {
    const next = writeSearch(canonicalParams, search, value)
    if (next !== null) setSearchParams(next)
  }

  function clearSearch() {
    setDraft('', false)
    commitSearch('')
    searchRef.current?.focus()
  }

  function clearFilters() {
    setDraft('', false)
    updateView(DEFAULT_VIEW)
  }

  return (
    <div className="space-y-6">
      <ContinueReading />
      <h1 className="text-3xl font-semibold tracking-tight text-slate-950">{t('title')}</h1>

      <div className="space-y-4 rounded-xl border border-slate-200 bg-white p-4">
        <div className="grid gap-3 sm:grid-cols-[minmax(0,1fr)_auto]">
          <div className="flex items-end gap-2">
            <div className="min-w-0 flex-1">
              <Input
                id="catalog-search"
                ref={searchRef}
                type="search"
                label={t('filters.search')}
                placeholder={t('filters.searchPlaceholder')}
                value={draft.value}
                maxLength={100}
                className="min-h-10 [&::-webkit-search-cancel-button]:hidden"
                onChange={(event) =>
                  setDraft(
                    event.target.value,
                    composingRef.current || event.nativeEvent.isComposing,
                  )
                }
                onCompositionStart={(event) => {
                  composingRef.current = true
                  setDraft(event.currentTarget.value, true)
                }}
                onCompositionEnd={(event) => {
                  composingRef.current = false
                  setDraft(event.currentTarget.value, false)
                }}
                onKeyDown={(event) => {
                  if (
                    event.key === 'Enter' &&
                    !composingRef.current &&
                    !event.nativeEvent.isComposing &&
                    event.nativeEvent.keyCode !== 229
                  ) {
                    event.preventDefault()
                    commitSearch(event.currentTarget.value)
                  }
                }}
              />
            </div>
            <Button
              variant="secondary"
              className="min-h-10"
              aria-label={t('filters.clearSearch')}
              disabled={!draft.value}
              onClick={clearSearch}
            >
              {t('filters.clear')}
            </Button>
          </div>
          <div className="space-y-1">
            <label htmlFor="catalog-sort" className="block text-sm font-medium text-slate-700">
              {t('filters.sort')}
            </label>
            <select
              id="catalog-sort"
              value={sort}
              onChange={(event) => updateView({ sort: event.target.value, page: 1 })}
              className="min-h-10 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm focus-visible:outline-2 focus-visible:outline-indigo-600"
            >
              {SORT_OPTIONS.map((option) => (
                <option key={option} value={option}>
                  {t(`sort.${option}`)}
                </option>
              ))}
            </select>
          </div>
        </div>

        <fieldset className="min-w-0">
          <legend className="mb-2 text-sm font-medium text-slate-700">{t('filters.genres')}</legend>
          <div className="flex flex-wrap items-center gap-2">
            <Button
              variant={genre ? 'secondary' : 'primary'}
              className="rounded-full"
              aria-pressed={!genre}
              onClick={() => changeGenre('')}
            >
              {t('filters.all')}
            </Button>
            {genres.data?.map(({ id, name, slug }) => (
              <Button
                key={id}
                variant={genre === slug ? 'primary' : 'secondary'}
                className="max-w-full rounded-full text-left break-words"
                aria-pressed={genre === slug}
                onClick={() => changeGenre(slug)}
              >
                {name}
              </Button>
            ))}
            {genres.isPending && <Spinner size="sm" />}
          </div>
          {genres.isError && (
            <div className="mt-3">
              <ErrorBox error={genres.error} onRetry={() => genres.refetch()} />
            </div>
          )}
        </fieldset>
      </div>

      <div className="space-y-4">
        <div className="flex min-h-5 flex-wrap items-baseline gap-x-3 text-sm text-slate-600">
          <p aria-live="polite" aria-atomic="true">
            {data &&
              t('results.summary', {
                first: formatter.format(first),
                last: formatter.format(last),
                total: formatter.format(data.total),
              })}
          </p>
          {books.isFetching && !books.isPending && (
            <span role="status" className="text-xs text-indigo-700">
              {t('results.updating')}
            </span>
          )}
        </div>
        <SearchResults
          books={books}
          hasFilters={Boolean(search || genre || page > 1)}
          onClearFilters={clearFilters}
        />
        {data && (
          <Pagination
            page={page}
            pageCount={Math.ceil(data.total / data.limit)}
            onPageChange={(nextPage) => updateView({ page: nextPage })}
          />
        )}
      </div>
    </div>
  )
}
