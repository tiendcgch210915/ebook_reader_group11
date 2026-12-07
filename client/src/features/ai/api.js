import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useLanguage } from '../../shared/i18n/useLanguage.js'
import { apiFetch } from '../../shared/api/apiFetch.js'
import { addAnswer } from './lib/store.js'

// F7 — AI API. Every POST sends lang (the UI language); answers come back as plain text/JSON.
export const aiKeys = {
  all: ['ai'],
  status: ['ai', 'status'],
  summary: (chapterId) => ['ai', 'summary', String(chapterId)],
  summarize: (chapterId) => ['ai', 'summarize', String(chapterId)],
  explain: ({ chapterId, mode, lang, text }) => ['ai', 'explain', String(chapterId), mode, lang, text],
  ask: (bookId) => ['ai', 'ask', String(bookId)],
}

const post = (path, body) => apiFetch(path, { method: 'POST', body })

// { enabled, model, limitPerHour, usedThisHour, resetInSec }; refetched when the drawer opens and
// after every AI request.
export function useAiStatus() {
  return useQuery({
    queryKey: aiKeys.status,
    queryFn: ({ signal }) => apiFetch('/ai/status', { signal }),
  })
}

// "No summary yet" is a normal answer: 404 AI_SUMMARY_NOT_FOUND becomes null.
async function fetchSummary(chapterId, signal) {
  try {
    return await apiFetch(`/ai/chapters/${encodeURIComponent(chapterId)}/summary`, { signal })
  } catch (error) {
    if (error.status === 404 && error.code === 'AI_SUMMARY_NOT_FOUND') return null
    throw error
  }
}

export function useChapterSummary(chapterId) {
  return useQuery({
    queryKey: aiKeys.summary(chapterId),
    queryFn: ({ signal }) => fetchSummary(chapterId, signal),
    staleTime: 5 * 60_000,
  })
}

// mutate({ force?, lang }) → the summary, written into the summary query.
export function useSummarize(chapterId) {
  const client = useQueryClient()
  return useMutation({
    mutationKey: aiKeys.summarize(chapterId),
    mutationFn: ({ force = false, lang }) => post('/ai/summarize', { chapterId, force, lang }),
    onSuccess: (summary) => client.setQueryData(aiKeys.summary(chapterId), summary),
    onSettled: () => client.invalidateQueries({ queryKey: aiKeys.status }),
  })
}

// One explanation per (chapter, text, mode, lang), kept for the session, so asking again is free.
// request = { chapterId, text, mode, lang } or null. A POST is never retried or refetched on its
// own, and it is not cancelled when the drawer closes (the answer is still cached).
export function useExplain(request) {
  const client = useQueryClient()
  return useQuery({
    queryKey: request ? aiKeys.explain(request) : ['ai', 'explain', 'none'],
    queryFn: async () => {
      const { chapterId, text, mode, lang } = request
      try {
        return await post('/ai/explain', { chapterId, text, mode, lang })
      } finally {
        client.invalidateQueries({ queryKey: aiKeys.status })
      }
    },
    enabled: Boolean(request),
    staleTime: Infinity,
    gcTime: 60 * 60_000,
    retry: false,
    retryOnMount: false,
    refetchOnMount: false,
    refetchOnReconnect: false,
  })
}

// mutate({ chapterId, question, lang }). Answers go to the per-book history (last 10, in memory),
// even if the panel was closed in the meantime.
export function useAsk(bookId) {
  const client = useQueryClient()
  return useMutation({
    mutationKey: aiKeys.ask(bookId),
    mutationFn: ({ chapterId, question, lang }) => post('/ai/ask', { chapterId, question, lang }),
    onSuccess: (result, { question, lang }) => addAnswer(bookId, { question, lang, result }),
    onSettled: () => client.invalidateQueries({ queryKey: aiKeys.status }),
  })
}

export function useRecommend() {
  const { language } = useLanguage()
  const client = useQueryClient()
  return useMutation({
    mutationKey: ['ai', 'recommend'],
    mutationFn: ({ lang = language, ...request }) => post('/ai/recommend', { ...request, lang }),
    onSettled: () => client.invalidateQueries({ queryKey: aiKeys.status }),
  })
}
