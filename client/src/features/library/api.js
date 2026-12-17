import { apiFetch } from '../../shared/api/apiFetch.js'

export const getShelf = (signal) => apiFetch('/me/shelf', { signal })
export const setShelfStatus = ({ bookId, status }) =>
  apiFetch(`/me/shelf/${bookId}`, { method: 'PUT', body: { status } })
export const removeFromShelf = (bookId) => apiFetch(`/me/shelf/${bookId}`, { method: 'DELETE' })

export function getNotes({ bookId, chapterId }, signal) {
  const query = new URLSearchParams()
  if (bookId != null) query.set('bookId', bookId)
  if (chapterId != null) query.set('chapterId', chapterId)
  return apiFetch(query.size ? '/me/notes?' + query : '/me/notes', { signal })
}
export const editNote = ({ id, content }) =>
  apiFetch(`/me/notes/${id}`, { method: 'PATCH', body: { content } })
export async function createNote(body) {
  const saved = await apiFetch('/me/notes', { method: 'POST', body })
  // A lost response may leave a saved note while the reader keeps editing the draft.
  return saved.content === body.content ? saved : editNote({ id: saved.id, content: body.content })
}
export const deleteNote = (id) => apiFetch(`/me/notes/${id}`, { method: 'DELETE' })
