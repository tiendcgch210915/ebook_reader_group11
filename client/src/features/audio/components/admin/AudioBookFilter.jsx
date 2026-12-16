import { useQuery } from '@tanstack/react-query'
import { useEffect, useId, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Button, ErrorBox, Input, Spinner } from '../../../../shared/ui/index.js'
import { bookQuery } from '../../../catalog/api.js'
import { useDebouncedValue } from '../../../catalog/hooks/useDebouncedValue.js'
import { useAudioBooks } from '../../api.js'

function BookOption({ selected, onClick, children }) {
  return (
    <button
      type="button"
      aria-pressed={selected}
      className={`block w-full rounded-md px-3 py-2 text-left text-sm break-words ${selected ? 'bg-indigo-50 font-medium text-indigo-800' : 'text-slate-700 hover:bg-slate-100'}`}
      onClick={onClick}
    >
      {children}
    </button>
  )
}

function BookOptions({ id, bookId, onSelect }) {
  const { t } = useTranslation('audio')
  const [draft, setDraft] = useState('')
  const term = draft.trim().normalize('NFC')
  const search = useDebouncedValue(term, 300)
  const books = useAudioBooks(search)
  const loading = search !== term || books.isPending
  const options = books.data?.pages.flatMap((page) => page.items) ?? []

  return (
    <div
      id={id}
      className="absolute inset-x-0 top-full z-20 mt-1 space-y-2 rounded-lg border border-slate-200 bg-white p-2 shadow-lg"
    >
      <Input
        type="search"
        aria-label={t('admin.filters.bookSearch')}
        placeholder={t('admin.filters.bookSearch')}
        autoFocus
        maxLength={100}
        value={draft}
        onChange={(event) => setDraft(event.target.value)}
      />
      <div className="max-h-56 overflow-y-auto overscroll-contain">
        <BookOption selected={bookId === undefined} onClick={() => onSelect()}>
          {t('admin.filters.allBooks')}
        </BookOption>
        {loading ? (
          <div className="px-3 py-2">
            <Spinner size="sm" />
          </div>
        ) : (
          options.map((book) => (
            <BookOption key={book.id} selected={book.id === bookId} onClick={() => onSelect(book)}>
              {book.title}
            </BookOption>
          ))
        )}
        {!loading && !books.isError && options.length === 0 && (
          <p role="status" className="px-3 py-2 text-sm text-slate-600">
            {t('admin.filters.noMatchingBooks')}
          </p>
        )}
      </div>
      {!loading && books.isError && (
        <ErrorBox
          error={books.error}
          onRetry={books.isFetchNextPageError ? books.fetchNextPage : books.refetch}
        />
      )}
      {!loading && books.hasNextPage && !books.isError && (
        <Button
          variant="ghost"
          className="w-full"
          loading={books.isFetchingNextPage}
          onClick={() => books.fetchNextPage()}
        >
          {t('admin.filters.moreBooks')}
        </Button>
      )}
    </div>
  )
}

export function AudioBookFilter({ bookId, onChange, controlClass }) {
  const { t } = useTranslation('audio')
  const id = useId()
  const root = useRef(null)
  const trigger = useRef(null)
  const [open, setOpen] = useState(false)
  const [picked, setPicked] = useState(null)
  const pickedTitle = picked?.id === bookId ? picked?.title : undefined
  const book = useQuery({
    ...bookQuery(String(bookId)),
    enabled: Boolean(bookId) && pickedTitle === undefined,
    staleTime: 60_000,
  })
  const title = bookId
    ? (pickedTitle ?? book.data?.title ?? `#${bookId}`)
    : t('admin.filters.allBooks')

  useEffect(() => {
    if (!open) return
    function closeOutside(event) {
      if (!root.current?.contains(event.target)) setOpen(false)
    }
    document.addEventListener('pointerdown', closeOutside)
    return () => document.removeEventListener('pointerdown', closeOutside)
  }, [open])

  function close() {
    setOpen(false)
    trigger.current?.focus()
  }

  return (
    <div
      ref={root}
      className="relative w-full min-w-0 space-y-1 sm:w-56"
      onBlur={(event) => {
        if (event.relatedTarget && !event.currentTarget.contains(event.relatedTarget))
          setOpen(false)
      }}
      onKeyDown={(event) => {
        if (!open || event.key !== 'Escape') return
        event.preventDefault()
        close()
      }}
    >
      <span id={`${id}-label`} className="block text-sm font-medium text-slate-700">
        {t('admin.filters.book')}
      </span>
      <button
        type="button"
        ref={trigger}
        aria-labelledby={`${id}-label ${id}-value`}
        aria-expanded={open}
        aria-controls={open ? `${id}-options` : undefined}
        title={bookId ? title : undefined}
        className={`${controlClass} flex items-center justify-between gap-3 text-left`}
        onClick={() => setOpen(!open)}
      >
        <span id={`${id}-value`} className="truncate">
          {title}
        </span>
        <span
          aria-hidden="true"
          className="mr-1 size-2 shrink-0 -translate-y-0.5 rotate-45 border-r-2 border-b-2 border-slate-500"
        />
      </button>
      {open && (
        <BookOptions
          id={`${id}-options`}
          bookId={bookId}
          onSelect={(option) => {
            setPicked(option)
            if (option?.id !== bookId) onChange(option?.id)
            close()
          }}
        />
      )}
    </div>
  )
}
