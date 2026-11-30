import { useMutation, useQueryClient } from '@tanstack/react-query'
import { createElement } from 'react'
import { Translation } from 'react-i18next'
import { apiFetch } from '../../shared/api/apiFetch.js'
import { useToast } from '../../shared/ui/useToast.js'

export function chapterQuery(id) {
  return {
    queryKey: ['catalog', 'admin', 'chapter', String(id)],
    queryFn: ({ signal }) => apiFetch('/admin/chapters/' + encodeURIComponent(id), { signal }),
    staleTime: 30000,
  }
}

export function useAdminWrite(path, method, notice) {
  const cache = useQueryClient()
  const toast = useToast()
  return useMutation({
    mutationFn: (body) => apiFetch(path, { method, body }),
    onSuccess: async () => {
      toast.show(
        createElement(Translation, { ns: 'admin-books' }, (t) => t(notice)),
        'success',
      )
      await cache.invalidateQueries({ queryKey: ['catalog'] })
    },
  })
}

const conflictFields = {
  GENRE_EXISTS: 'name',
  CHAPTER_NO_EXISTS: 'chapterNo',
  GENRE_NOT_FOUND: 'genreIds',
}

export function mapFormError(error, setError, values) {
  const field = conflictFields[error.code]
  if (field && Object.hasOwn(values, field)) {
    setError(
      field,
      { type: 'server', message: 'admin-books:errors.' + error.code },
      { shouldFocus: true },
    )
    return
  }
  if (error.code !== 'VALIDATION_ERROR') return
  for (const path of Object.keys(error.errors ?? {})) {
    const [name] = path.split('.')
    if (Object.hasOwn(values, name))
      setError(name, { type: 'server', message: 'admin-books:validation.invalid' })
  }
}
