import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { createElement } from 'react'
import { useTranslation } from 'react-i18next'
import { useAuth } from '../../shared/auth/useAuth.js'
import { getErrorMessage } from '../../shared/i18n/getErrorMessage.js'
import { useToast } from '../../shared/ui/index.js'
import * as api from './api.js'

const shelfKey = ['library', 'shelf']
const notesKey = ['library', 'notes']

function usePrivateQuery(queryKey, queryFn, enabled = true) {
  const { user } = useAuth()
  return useQuery({
    queryKey,
    queryFn,
    // The public query keys stay stable, but a new login gets its own cached results.
    queryKeyHashFn: (key) => JSON.stringify([user?.id, ...key]),
    enabled: Boolean(user) && enabled,
  })
}

export function useShelf() {
  return usePrivateQuery(shelfKey, ({ signal }) => api.getShelf(signal))
}

export function useNotes(chapterId) {
  return usePrivateQuery([...notesKey, chapterId ?? 'all'], ({ signal }) =>
    api.getNotes({ chapterId }, signal),
  )
}

export function useBookNotes(bookId, enabled) {
  return usePrivateQuery(
    [...notesKey, 'book', bookId],
    ({ signal }) => api.getNotes({ bookId }, signal),
    enabled,
  )
}

function MutationMessage({ messageKey, error }) {
  const { t } = useTranslation('library')
  return error ? getErrorMessage(error) : t(messageKey)
}

function useLibraryMutation(mutationFn, queryKey, messageKey) {
  const client = useQueryClient()
  const { show } = useToast()
  return useMutation({
    mutationFn,
    onSuccess: () => {
      show(createElement(MutationMessage, { messageKey }), 'success')
      return client.invalidateQueries({ queryKey })
    },
    onError: (error) => show(createElement(MutationMessage, { error }), 'error'),
  })
}

export function useSetShelfStatus() {
  return useLibraryMutation(api.setShelfStatus, shelfKey, 'toast.shelfSaved')
}
export function useRemoveFromShelf() {
  return useLibraryMutation(api.removeFromShelf, shelfKey, 'toast.shelfRemoved')
}
export function useCreateNote() {
  return useLibraryMutation(api.createNote, notesKey, 'toast.noteCreated')
}
export function useEditNote() {
  return useLibraryMutation(api.editNote, notesKey, 'toast.noteEdited')
}
export function useDeleteNote() {
  return useLibraryMutation(api.deleteNote, notesKey, 'toast.noteDeleted')
}
