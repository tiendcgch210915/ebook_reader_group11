// What the player shows, derived from the chapter query and the generate mutation:
//   loading → skeleton · error → ErrorBox + retry · idle → "Listen" · preparing → elapsed time
//   mp3 → MP3 controls · device → Web Speech API with a one-line reason
// The POST answers 413/422/429/503 when generated audio is impossible right now.
const DEVICE_STATUSES = new Set([413, 422, 429, 503])
const EXPLAINED = new Set(['NOT_CONFIGURED', 'LANGUAGE_UNSUPPORTED'])

export function resolveView({ query, generate, broken, timedOut }) {
  if (generate.isError) {
    return DEVICE_STATUSES.has(generate.error.status)
      ? { kind: 'device', error: generate.error }
      : { kind: 'error', error: generate.error, retry: 'generate' }
  }
  if (broken) return { kind: 'device', reason: 'PLAYBACK' }

  const { data } = query
  if (!data) {
    return query.isError
      ? { kind: 'error', error: query.error, retry: 'query' }
      : { kind: 'loading' }
  }
  if (data.status === 'READY') return { kind: 'mp3', data }
  if (generate.isPending || data.status === 'PENDING')
    return timedOut ? { kind: 'device', reason: 'TIMEOUT' } : { kind: 'preparing' }
  if (!data.canGenerate)
    return { kind: 'device', reason: EXPLAINED.has(data.reason) ? data.reason : 'UNAVAILABLE' }
  // This player asked for the audio and the job then failed.
  if (generate.isSuccess && data.reason === 'FAILED') return { kind: 'device', reason: 'FAILED' }
  return { kind: 'idle' }
}
