import { useInfiniteQuery, useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { apiFetch } from '../../shared/api/apiFetch.js'
import { booksQuery } from '../catalog/api.js'

const READY_FRESH_MS = 30 * 60_000
const PENDING_POLL_MS = 1000
// The player gives up on generated audio once its progress has not moved for this long.
export const PENDING_STALL_MS = 2 * 60_000
const ADMIN_POLL_MS = 3000

export const audioKeys = {
  all: ['audio'],
  chapter: (chapterId) => ['audio', 'chapter', String(chapterId)],
  admin: ['audio', 'admin'],
  adminList: (params) => ['audio', 'admin', 'list', params],
  books: (search) => ['audio', 'books', search],
}

const chapterPath = (chapterId) => `/chapters/${encodeURIComponent(chapterId)}/audio`
const adminPath = (chapterId) => `/admin/chapters/${encodeURIComponent(chapterId)}/audio`

// When each chapter's preparing progress last moved (shared by every player that shows it).
const lastMove = new Map() // chapterId → { mark, at }
export const pendingMovedAt = (chapterId) => lastMove.get(String(chapterId))?.at

// "No audio yet" is a normal answer: a 404 AUDIO_NOT_FOUND becomes data,
// built from the reason, canGenerate and language fields of its body.
async function fetchChapterAudio(chapterId, signal) {
  try {
    return await apiFetch(chapterPath(chapterId), { signal })
  } catch (error) {
    if (error.status !== 404 || error.code !== 'AUDIO_NOT_FOUND') throw error
    const { reason, canGenerate, language } = error.body
    return {
      status: 'UNAVAILABLE',
      reason: reason ?? 'NONE',
      canGenerate: canGenerate === true,
      language: language ?? null,
    }
  }
}

export function chapterAudioQuery(chapterId) {
  return {
    queryKey: audioKeys.chapter(chapterId),
    queryFn: ({ signal }) => fetchChapterAudio(chapterId, signal),
    // A READY answer holds a signed URL valid for hours: keep it for 30 minutes.
    staleTime: (query) => (query.state.data?.status === 'READY' ? READY_FRESH_MS : 0),
    // Poll every second while PENDING (the answer carries the progress); stop once the progress
    // has not moved for 2 minutes (the player then reads with the device voice).
    refetchInterval: (query) => {
      const key = String(chapterId)
      const data = query.state.data
      if (data?.status !== 'PENDING') {
        lastMove.delete(key)
        return false
      }
      const mark = `${data.queued}:${data.progress}`
      if (lastMove.get(key)?.mark !== mark) lastMove.set(key, { mark, at: Date.now() })
      return Date.now() - lastMove.get(key).at < PENDING_STALL_MS ? PENDING_POLL_MS : false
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

export function useAudioBooks(search) {
  return useInfiniteQuery({
    queryKey: audioKeys.books(search),
    initialPageParam: 1,
    queryFn: ({ pageParam, signal }) =>
      booksQuery({ search, sort: 'title_asc', page: pageParam, limit: 20 }).queryFn({ signal }),
    getNextPageParam: ({ page, limit, total }) => (page * limit < total ? page + 1 : undefined),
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
