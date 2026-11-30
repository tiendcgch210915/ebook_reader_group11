import { zodResolver } from '@hookform/resolvers/zod'
import { useQuery } from '@tanstack/react-query'
import { useState } from 'react'
import { useForm } from 'react-hook-form'
import { useTranslation } from 'react-i18next'
import { Button, EmptyState, ErrorBox, Input, Spinner } from '../../../shared/ui/index.js'
import { genresQuery } from '../../catalog/api.js'
import { mapFormError, useAdminWrite } from '../api.js'
import { ConfirmDialog } from '../components/ConfirmDialog.jsx'
import { genreSchema } from './schemas.js'

function GenreForm({ genre, onClose }) {
  const { t } = useTranslation('admin-books')
  const {
    register,
    reset,
    handleSubmit,
    setError,
    formState: { errors },
  } = useForm({
    resolver: zodResolver(genreSchema),
    defaultValues: { name: genre?.name ?? '' },
  })
  const save = useAdminWrite(
    genre ? '/admin/genres/' + genre.id : '/admin/genres',
    genre ? 'PUT' : 'POST',
    genre ? 'notice.genreSaved' : 'notice.genreAdded',
  )
  function submit(values) {
    save.mutate(values, {
      onError: (error) => mapFormError(error, setError, values),
      onSuccess: () => {
        if (genre) onClose()
        else reset({ name: '' })
      },
    })
  }
  return (
    <form noValidate onSubmit={handleSubmit(submit)} className="space-y-3">
      <div className="flex flex-wrap items-start gap-2">
        <div className="w-full sm:max-w-xs">
          <Input
            id={'genre-name-' + (genre?.id ?? 'new')}
            label={t('fields.name')}
            error={errors.name?.message}
            autoFocus={Boolean(genre)}
            disabled={save.isPending}
            {...register('name')}
          />
        </div>
        <div className="flex gap-2 sm:mt-6">
          <Button type="submit" loading={save.isPending}>
            {t(genre ? 'actions.save' : 'genres.add')}
          </Button>
          {genre && (
            <Button variant="secondary" disabled={save.isPending} onClick={onClose}>
              {t('actions.cancel')}
            </Button>
          )}
        </div>
      </div>
      {save.isError && save.error.code !== 'GENRE_EXISTS' && <ErrorBox error={save.error} />}
    </form>
  )
}

export function AdminGenresPage() {
  const { t, i18n } = useTranslation('admin-books')
  const genres = useQuery(genresQuery())
  const [editing, setEditing] = useState(null)
  const [deleting, setDeleting] = useState(null)
  const numbers = new Intl.NumberFormat(i18n.language)
  return (
    <section className="min-w-0 space-y-5">
      <h1 tabIndex={-1} className="text-3xl font-semibold tracking-tight">
        {t('genres.heading')}
      </h1>
      <div className="rounded-xl border border-slate-200 bg-white p-4">
        <GenreForm />
      </div>
      {genres.isPending ? (
        <Spinner />
      ) : genres.isError ? (
        <ErrorBox error={genres.error} onRetry={genres.refetch} />
      ) : !genres.data.length ? (
        <EmptyState title={t('genres.empty')} />
      ) : (
        <div
          className="overflow-x-auto rounded-xl border border-slate-200 bg-white"
          role="region"
          aria-label={t('genres.heading')}
          tabIndex={0}
        >
          <table className="w-full text-left text-sm">
            <thead className="bg-slate-100 text-slate-700">
              <tr>
                {['name', 'slug', 'books', 'actions'].map((field) => (
                  <th scope="col" className="p-3 font-medium" key={field}>
                    {t('fields.' + field)}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {genres.data.map((genre) => (
                <tr className="border-t border-slate-200" key={genre.id}>
                  {editing === genre.id ? (
                    <td colSpan={4} className="p-3">
                      <GenreForm genre={genre} onClose={() => setEditing(null)} />
                    </td>
                  ) : (
                    <>
                      <th scope="row" className="min-w-40 p-3">
                        {genre.name}
                      </th>
                      <td className="p-3 text-slate-600">{genre.slug}</td>
                      <td className="p-3 tabular-nums">{numbers.format(genre.bookCount)}</td>
                      <td className="p-3">
                        <div className="flex gap-1">
                          <Button variant="secondary" onClick={() => setEditing(genre.id)}>
                            {t('actions.rename')}
                          </Button>
                          <Button
                            variant="ghost"
                            className="text-red-700"
                            onClick={(event) =>
                              setDeleting({ ...genre, trigger: event.currentTarget })
                            }
                          >
                            {t('actions.delete')}
                          </Button>
                        </div>
                      </td>
                    </>
                  )}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      {deleting && (
        <ConfirmDialog
          trigger={deleting.trigger}
          title={t('confirm.genreTitle', { name: deleting.name })}
          description={t('confirm.genreEffect', {
            count: deleting.bookCount,
            n: numbers.format(deleting.bookCount),
          })}
          path={'/admin/genres/' + deleting.id}
          notice="notice.genreDeleted"
          onClose={() => setDeleting(null)}
          onDeleted={() => setDeleting(null)}
        />
      )}
    </section>
  )
}
