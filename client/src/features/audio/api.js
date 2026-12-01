import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { apiFetch } from '../../shared/api/apiFetch.js'

const READY_FRESH_MS = 30 * 60_000
const PENDING_POLL_MS = 2000
export const PENDING_GIVE_UP_MS = 3 * 60_000
const ADMIN_POLL_MS = 3000

export const audioKeys = {
  all: ['audio'],
  chapter: (chapterId) => ['audio', 'chapter', String(chapterId)],
  admin: ['audio', 'admin'],
  adminList: (params) => ['audio', 'admin', 'list', params],
  books: ['audio', 'books'],
}

const chapterPath = (chapterId) => `/chapters/${encodeURIComponent(chapterId)}/audio`
const adminPath = (chapterId) => `/admin/chapters/${encodeURIComponent(chapterId)}/audio`

// When polling for a chapter started (shared by every player that shows it).
const pendingSince = new Map()
export const pendingStartedAt = (chapterId) => pendingSince.get(String(chapterId))

// "No audio yet" is a normal answer: a 404 AUDIO_NOT_FOUND becomes data.
// apiFetch keeps only message/code/errors, so the server repeats reason etc. inside errors.
async function fetchChapterAudio(chapterId, signal) {
  try {
    return await apiFetch(chapterPath(chapterId), { signal })
  } catch (error) {
    if (error.status !== 404 || error.code !== 'AUDIO_NOT_FOUND') throw error
    const detail = (name) => error.errors?.[name]?.[0]
    return {
      status: 'UNAVAILABLE',
      reason: detail('reason') ?? 'NONE',
      canGenerate: detail('canGenerate') === 'true',
      language: detail('language') ?? null,
    }
  }
}

export function chapterAudioQuery(chapterId) {
  return {
    queryKey: audioKeys.chapter(chapterId),
    queryFn: ({ signal }) => fetchChapterAudio(chapterId, signal),
    // A READY answer holds a signed URL valid for hours: keep it for 30 minutes.
    staleTime: (query) => (query.state.data?.status === 'READY' ? READY_FRESH_MS : 0),
    // Poll every 2 s while PENDING; give up after 3 minutes (the player then treats it as failed).
    refetchInterval: (query) => {
      const key = String(chapterId)
      if (query.state.data?.status !== 'PENDING') {
        pendingSince.delete(key)
        return false
      }
      if (!pendingSince.has(key)) pendingSince.set(key, Date.now())
      return Date.now() - pendingSince.get(key) < PENDING_GIVE_UP_MS ? PENDING_POLL_MS : false
    },
  }
}

export function useChapterAudio(chapterId) {
  return useQuery(chapterAudioQuery(chapterId))
}

// POST /chapters/:id/audio → { status: 'PENDING' } (202) or the READY view (200).
export function useGenerateAudio() {
  const client = useQueryClient()
  return useMutation({
    mutationFn: (chapterId) => apiFetch(chapterPath(chapterId), { method: 'POST' }),
    onSuccess: (result, chapterId) => client.setQueryData(audioKeys.chapter(chapterId), result),
  })
}

// ---- Admin ----------------------------------------------------------------------------------

export function adminAudioQuery(params) {
  const search = new URLSearchParams(
    Object.entries(params).filter(([, value]) => value !== undefined && value !== ''),
  )
  return {
    queryKey: audioKeys.adminList(params),
    queryFn: ({ signal }) => apiFetch(`/admin/audio?${search}`, { signal }),
    placeholderData: (previous) => previous,
    refetchInterval: (query) =>
      query.state.data?.items.some((item) => item.status === 'pending') ? ADMIN_POLL_MS : false,
  }
}

export function useAdminAudio(params) {
  return useQuery(adminAudioQuery(params))
}

export function useAudioBooks() {
  return useQuery({
    queryKey: audioKeys.books,
    queryFn: ({ signal }) => apiFetch('/books?limit=50&sort=title_asc', { signal }),
    staleTime: 60_000,
  })
}

function useAdminWrite(request) {
  const client = useQueryClient()
  return useMutation({
    mutationFn: request,
    onSettled: (_result, _error, { chapterId }) =>
      Promise.all([
        client.invalidateQueries({ queryKey: audioKeys.admin }),
        client.invalidateQueries({ queryKey: audioKeys.chapter(chapterId) }),
      ]),
  })
}

// mutate({ chapterId, voice: 'default' | 'hd', force })
export function useAdminGenerate() {
  return useAdminWrite(({ chapterId, voice, force }) =>
    apiFetch(adminPath(chapterId), { method: 'POST', body: { voice, force } }),
  )
}

// mutate({ chapterId })
export function useAdminDeleteAudio() {
  return useAdminWrite(({ chapterId }) => apiFetch(adminPath(chapterId), { method: 'DELETE' }))
}
