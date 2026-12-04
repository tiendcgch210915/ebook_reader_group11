import { apiFetch } from '../../shared/api/apiFetch.js'

export const getShelf = (signal) => apiFetch('/me/shelf', { signal })
export const setShelfStatus = ({ bookId, status }) =>
  apiFetch(`/me/shelf/${bookId}`, { method: 'PUT', body: { status } })
export const removeFromShelf = (bookId) => apiFetch(`/me/shelf/${bookId}`, { method: 'DELETE' })

export const getNotes = (chapterId, signal) =>
  apiFetch(chapterId == null ? '/me/notes' : `/me/notes?chapterId=${chapterId}`, { signal })
export const createNote = (body) => apiFetch('/me/notes', { method: 'POST', body })
export const editNote = ({ id, content }) =>
  apiFetch(`/me/notes/${id}`, { method: 'PATCH', body: { content } })
export const deleteNote = (id) => apiFetch(`/me/notes/${id}`, { method: 'DELETE' })
