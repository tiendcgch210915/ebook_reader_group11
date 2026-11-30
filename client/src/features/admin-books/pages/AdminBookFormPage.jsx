import { zodResolver } from '@hookform/resolvers/zod'
import { useQuery } from '@tanstack/react-query'
import { useState } from 'react'
import { Controller, useForm, useWatch } from 'react-hook-form'
import { useTranslation } from 'react-i18next'
import { Link, useNavigate, useParams } from 'react-router'
import { Button, EmptyState, ErrorBox, Input, Spinner } from '../../../shared/ui/index.js'
import { bookQuery, genresQuery } from '../../catalog/api.js'
import { BookCover } from '../../catalog/components/BookCard.jsx'
import { chapterQuery, mapFormError, useAdminWrite } from '../api.js'
import { ConfirmDialog } from '../components/ConfirmDialog.jsx'
import { bookSchema, chapterSchema, isCoverUrl } from './schemas.js'

const panel = 'space-y-5 rounded-xl border border-slate-200 bg-white p-4 sm:p-6'
const labelClass = 'mb-1 block text-sm font-medium text-slate-700'
const controlClass =
  'w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm focus:outline-indigo-600 aria-invalid:border-red-500'
const helperClass = 'mt-1 text-sm text-slate-600'

function FieldError({ id, error }) {
  const { t } = useTranslation('admin-books')
  return (
    error && (
      <p id={id} className="text-sm text-red-700">
        {t(error.message)}
      </p>
    )
  )
}

function metadata(book) {
  return {
    title: book?.title ?? '',
    author: book?.author ?? '',
    description: book?.description ?? '',
    language: book?.language ?? 'vi',
    coverUrl: book?.coverUrl ?? '',
    genreIds: book?.genres.map((g) => g.id) ?? [],
  }
}

function BookForm({ book, genres }) {
  const { t } = useTranslation('admin-books')
  const navigate = useNavigate()
  const {
    register,
    control,
    handleSubmit,
    setError,
    reset,
    formState: { errors },
  } = useForm({
    defaultValues: metadata(book),
    resolver: zodResolver(bookSchema),
  })
  const [coverUrl, title] = useWatch({ control, name: ['coverUrl', 'title'] })
  const save = useAdminWrite(
    book ? '/admin/books/' + book.id : '/admin/books',
    book ? 'PUT' : 'POST',
    book ? 'notice.bookSaved' : 'notice.bookCreated',
  )
  function submit(values) {
    save.mutate(values, {
      onError: (error) => mapFormError(error, setError, values),
      onSuccess: (saved) => {
        if (!book) navigate('/admin/books/' + saved.id, { replace: true })
        else reset(metadata(saved))
      },
    })
  }
  return (
    <form noValidate onSubmit={handleSubmit(submit)} className={panel}>
      <fieldset disabled={save.isPending} className="min-w-0 space-y-4">
        <div className="grid gap-4 sm:grid-cols-2">
          <Input label={t('fields.title')} error={errors.title?.message} {...register('title')} />
          <Input
            label={t('fields.author')}
            error={errors.author?.message}
            {...register('author')}
          />
        </div>
        <div>
          <label className={labelClass} htmlFor="description">
            {t('fields.description')}
          </label>
          <textarea
            id="description"
            rows={4}
            className={controlClass}
            aria-invalid={!!errors.description}
            aria-describedby={errors.description && 'description-error'}
            {...register('description')}
          />
          <FieldError id="description-error" error={errors.description} />
        </div>
        <div className="grid grid-cols-[4rem_minmax(0,1fr)] items-center gap-4">
          <BookCover
            title={title || ''}
            coverUrl={isCoverUrl(coverUrl) ? coverUrl : null}
            className="w-16 rounded"
          />
          <div>
            <Input
              label={t('fields.coverUrl')}
              type="text"
              aria-describedby="cover-help"
              error={errors.coverUrl?.message}
              {...register('coverUrl')}
            />
            <p id="cover-help" className={helperClass}>
              {t('books.coverHelp')}
            </p>
          </div>
        </div>
        <div className="max-w-xs">
          <label className={labelClass} htmlFor="language">
            {t('fields.language')}
          </label>
          <select
            id="language"
            className={controlClass}
            aria-invalid={!!errors.language}
            aria-describedby={errors.language && 'language-error'}
            {...register('language')}
          >
            {['vi', 'en'].map((lang) => (
              <option key={lang} value={lang}>
                {t('languages.' + lang)}
              </option>
            ))}
            {book && !['vi', 'en'].includes(book.language) && (
              <option value={book.language}>{book.language}</option>
            )}
          </select>
          <FieldError id="language-error" error={errors.language} />
        </div>
        <fieldset aria-describedby={errors.genreIds && 'genres-error'}>
          <legend className={labelClass}>{t('fields.genres')}</legend>
          <Controller
            name="genreIds"
            control={control}
            render={({ field }) => (
              <div className="flex flex-wrap gap-2">
                {genres.map((g, i) => {
                  const selected = field.value.includes(g.id)
                  return (
                    <Button
                      key={g.id}
                      ref={i === 0 ? field.ref : undefined}
                      variant={selected ? 'primary' : 'secondary'}
                      className="rounded-full"
                      aria-pressed={selected}
                      onBlur={field.onBlur}
                      onClick={() =>
                        field.onChange(
                          selected
                            ? field.value.filter((id) => id !== g.id)
                            : [...field.value, g.id],
                        )
                      }
                    >
                      {g.name}
                    </Button>
                  )
                })}
                {!genres.length && <p className={helperClass}>{t('genres.empty')}</p>}
              </div>
            )}
          />
          <FieldError id="genres-error" error={errors.genreIds} />
        </fieldset>
      </fieldset>
      {save.isError && <ErrorBox error={save.error} />}
      <Button type="submit" loading={save.isPending}>
        {t(book ? 'actions.save' : 'books.add')}
      </Button>
    </form>
  )
}

function ChapterForm({ bookId, chapter, nextNumber, onClose }) {
  const { t, i18n } = useTranslation('admin-books')
  const {
    register,
    control,
    handleSubmit,
    setError,
    formState: { errors },
  } = useForm({
    resolver: zodResolver(chapterSchema),
    defaultValues: {
      title: chapter?.title ?? '',
      content: chapter?.content ?? '',
      chapterNo: chapter?.chapterNo ?? nextNumber,
    },
  })
  const content = useWatch({ name: 'content', control })
  const save = useAdminWrite(
    chapter ? '/admin/chapters/' + chapter.id : '/admin/books/' + bookId + '/chapters',
    chapter ? 'PUT' : 'POST',
    'notice.chapterSaved',
  )
  return (
    <form
      noValidate
      className={panel}
      onSubmit={handleSubmit((values) =>
        save.mutate(values, {
          onError: (error) => mapFormError(error, setError, values),
          onSuccess: onClose,
        }),
      )}
    >
      <h3 className="text-lg font-semibold">{t(chapter ? 'chapters.edit' : 'chapters.add')}</h3>
      <fieldset disabled={save.isPending} className="min-w-0 space-y-4">
        <div className="grid gap-4 sm:grid-cols-[minmax(0,1fr)_9rem]">
          <div>
            <Input
              id="chapter-title"
              label={t('fields.title')}
              aria-describedby="chapter-title-help"
              error={errors.title?.message}
              {...register('title')}
            />
            <p className={helperClass} id="chapter-title-help">
              {t('chapters.titleHelp')}
            </p>
          </div>
          <Input
            id="chapter-no"
            label={t('fields.chapterNo')}
            type="number"
            min={1}
            step={1}
            error={errors.chapterNo?.message}
            {...register('chapterNo', {
              setValueAs: (value) => (value === '' ? undefined : Number(value)),
            })}
          />
        </div>
        <div>
          <label htmlFor="chapter-content" className={labelClass}>
            {t('fields.content')}
          </label>
          <textarea
            id="chapter-content"
            rows={12}
            className={controlClass}
            aria-invalid={!!errors.content}
            aria-describedby={'content-help' + (errors.content ? ' content-error' : '')}
            {...register('content')}
          />
          <div className="flex flex-wrap justify-between gap-1">
            <p className={helperClass} id="content-help">
              {t('chapters.contentHelp')}
            </p>
            <p className={helperClass}>
              {t('chapters.characters', {
                n: new Intl.NumberFormat(i18n.language).format(content?.length ?? 0),
              })}
            </p>
          </div>
          <FieldError id="content-error" error={errors.content} />
        </div>
      </fieldset>
      {save.isError && <ErrorBox error={save.error} />}
      <div className="flex gap-2">
        <Button type="submit" loading={save.isPending}>
          {t('actions.save')}
        </Button>
        <Button variant="secondary" disabled={save.isPending} onClick={onClose}>
          {t('actions.cancel')}
        </Button>
      </div>
    </form>
  )
}

function ChapterEditor({ id, bookId, nextNumber, onClose }) {
  const chapter = useQuery({ ...chapterQuery(id), enabled: id !== 'new' })
  if (id !== 'new') {
    if (chapter.isPending) return <Spinner />
    if (chapter.isError) return <ErrorBox error={chapter.error} onRetry={chapter.refetch} />
  }
  return (
    <ChapterForm bookId={bookId} chapter={chapter.data} nextNumber={nextNumber} onClose={onClose} />
  )
}

function ChapterRow({ chapter, onEdit, onDelete }) {
  const { t, i18n } = useTranslation('admin-books')
  const detail = useQuery(chapterQuery(chapter.id))
  const numbers = new Intl.NumberFormat(i18n.language)
  return (
    <li className="flex flex-wrap items-center justify-between gap-2 p-3">
      <div className="min-w-0">
        <p className="font-medium break-words">
          {t('chapterLabel', { n: numbers.format(chapter.chapterNo), title: chapter.title })}
        </p>
        {detail.isPending ? (
          <Spinner size="sm" />
        ) : detail.isError ? (
          <ErrorBox error={detail.error} onRetry={detail.refetch} />
        ) : (
          <p className="text-sm text-slate-600">
            {t('chapters.characters', { n: numbers.format(detail.data.content.length) })}
          </p>
        )}
      </div>
      <div className="flex gap-1">
        <Button variant="secondary" onClick={() => onEdit(chapter.id)}>
          {t('actions.edit')}
        </Button>
        <Button
          variant="ghost"
          className="text-red-700"
          onClick={(event) => onDelete({ ...chapter, trigger: event.currentTarget })}
        >
          {t('actions.delete')}
        </Button>
      </div>
    </li>
  )
}

function Chapters({ book }) {
  const { t } = useTranslation('admin-books')
  const [editing, setEditing] = useState(null)
  const [deleting, setDeleting] = useState(null)
  const nextNumber = (book.chapters.at(-1)?.chapterNo ?? 0) + 1
  return (
    <section className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-xl font-semibold">{t('fields.chapters')}</h2>
        <Button variant="secondary" onClick={() => setEditing('new')}>
          {t('chapters.add')}
        </Button>
      </div>
      {editing !== null && (
        <ChapterEditor
          key={editing}
          id={editing}
          bookId={book.id}
          nextNumber={nextNumber}
          onClose={() => setEditing(null)}
        />
      )}
      {book.chapters.length ? (
        <ol className="divide-y divide-slate-200 rounded-xl border border-slate-200 bg-white">
          {book.chapters.map((chapter) => (
            <ChapterRow
              key={chapter.id}
              chapter={chapter}
              onEdit={setEditing}
              onDelete={setDeleting}
            />
          ))}
        </ol>
      ) : (
        <EmptyState title={t('chapters.empty')} />
      )}
      {deleting && (
        <ConfirmDialog
          trigger={deleting.trigger}
          title={t('confirm.chapterTitle', { name: deleting.title })}
          description={t('confirm.chapterEffect', { name: deleting.title })}
          path={'/admin/chapters/' + deleting.id}
          notice="notice.chapterDeleted"
          onClose={() => setDeleting(null)}
          onDeleted={() => {
            if (editing === deleting.id) setEditing(null)
            setDeleting(null)
          }}
        />
      )}
    </section>
  )
}

export function AdminBookFormPage() {
  const { id } = useParams()
  const { t } = useTranslation('admin-books')
  const create = id === 'new'
  const book = useQuery({ ...bookQuery(id), enabled: !create })
  const genres = useQuery(genresQuery())
  return (
    <section className="mx-auto max-w-3xl space-y-5">
      <Link className="text-sm font-medium text-indigo-700 hover:underline" to="/admin/books">
        {t('books.back')}
      </Link>
      <h1 tabIndex={-1} className="text-3xl font-semibold tracking-tight">
        {t(create ? 'books.add' : 'books.edit')}
      </h1>
      {!create && book.isError ? (
        <ErrorBox error={book.error} onRetry={book.refetch} />
      ) : genres.isError ? (
        <ErrorBox error={genres.error} onRetry={genres.refetch} />
      ) : genres.isPending || (!create && book.isPending) ? (
        <Spinner />
      ) : (
        <>
          <BookForm key={'book-' + id} book={create ? null : book.data} genres={genres.data} />
          {!create && <Chapters key={'chapters-' + id} book={book.data} />}
        </>
      )}
    </section>
  )
}
