import { z } from 'zod'
import { apiFetch } from '../../shared/api/apiFetch.js'

const progressBody = z.object({
  chapterNo: z
    .int32({ error: 'reader:validation.chapterNo' })
    .min(1, 'reader:validation.chapterNo'),
  position: z
    .number({ error: 'reader:validation.position' })
    .min(0, 'reader:validation.position')
    .max(100000, 'reader:validation.position'),
})
const writes = new Map()
const progressKey = (userId, bookId) => ['reader', 'progress', userId, 'book', String(bookId)]
const listKey = (userId) => ['reader', 'progress', userId, 'list']
const scopeId = (userId, bookId) => `reader:${userId}:${bookId}`
const path = (bookId) => `/me/progress/${encodeURIComponent(bookId)}`

export function chapterQuery(userId, bookId, chapterNo) {
  return {
    queryKey: ['reader', 'chapter', userId, bookId, chapterNo],
    queryFn: ({ signal }) =>
      apiFetch(`/read/${encodeURIComponent(bookId)}/${encodeURIComponent(chapterNo)}`, { signal }),
  }
}

export function progressQuery(userId, bookId) {
  return {
    queryKey: progressKey(userId, bookId),
    queryFn: async ({ signal }) => {
      await writes.get(scopeId(userId, bookId))?.request.catch(() => {})
      return apiFetch(path(bookId), { signal })
    },
  }
}

export function progressListQuery(userId) {
  return {
    queryKey: listKey(userId),
    queryFn: ({ signal }) => apiFetch('/me/progress?limit=6', { signal }),
  }
}

// One ordered stream per account and book, including the last write from an unmounting chapter.
export function pendingProgress(userId, bookId) {
  return writes.get(scopeId(userId, bookId))?.body
}

export function writeProgress(client, userId, bookId, token, values) {
  const id = scopeId(userId, bookId)
  const body = progressBody.parse(values)
  const mutation = client.getMutationCache().build(client, {
    mutationKey: progressKey(userId, bookId),
    scope: { id },
    networkMode: 'always',
    mutationFn: () =>
      apiFetch(path(bookId), {
        method: 'PUT',
        body,
        keepalive: true,
        headers: { Authorization: `Bearer ${token}` },
      }),
  })
  const request = mutation
    .execute()
    .then((saved) => {
      if (writes.get(id)?.request === request) {
        client.setQueryData(progressKey(userId, bookId), saved)
        void client.invalidateQueries({ queryKey: listKey(userId), exact: true })
      }
      return saved
    })
    .finally(() => {
      if (writes.get(id)?.request === request) writes.delete(id)
    })
  writes.set(id, { request, body })
  return request
}
