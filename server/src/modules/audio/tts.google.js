import { TextToSpeechClient } from '@google-cloud/text-to-speech'
// config.js resolves GOOGLE_APPLICATION_CREDENTIALS to an absolute path before any client starts.
import '../../core/config.js'
import { AppError } from '../../core/errors.js'

const TIMEOUT_MS = 60_000
// gRPC status → API code. Everything else (UNAVAILABLE, DEADLINE_EXCEEDED, auth errors, …)
// becomes AUDIO_PROVIDER_ERROR.
const CODES = {
  3: 'AUDIO_PROVIDER_INVALID', // INVALID_ARGUMENT: unknown voice, input too long
  7: 'AUDIO_PROVIDER_DENIED', // PERMISSION_DENIED: API off, billing, missing role
  8: 'AUDIO_PROVIDER_QUOTA', // RESOURCE_EXHAUSTED
  INVALID_ARGUMENT: 'AUDIO_PROVIDER_INVALID',
  PERMISSION_DENIED: 'AUDIO_PROVIDER_DENIED',
  RESOURCE_EXHAUSTED: 'AUDIO_PROVIDER_QUOTA',
}

let client
const getClient = () => (client ??= new TextToSpeechClient())

// vi-VN-Wavenet-A → vi-VN
export const languageCodeOf = (voiceName) => voiceName.split('-').slice(0, 2).join('-')

// One request per chunk, in order; onChunk(chars) runs after each one (job progress).
// Logs ids, sizes and timing only: never credentials or text.
export async function synthesize(chunks, voiceName, { chapterId, onChunk } = {}) {
  const started = Date.now()
  const chars = chunks.reduce((total, chunk) => total + chunk.length, 0)
  const log = (outcome) =>
    console.log(
      `[audio] tts chapter=${chapterId ?? '-'} chunks=${chunks.length} chars=${chars} ms=${Date.now() - started} ${outcome}`,
    )
  const voice = { languageCode: languageCodeOf(voiceName), name: voiceName }
  const buffers = []
  try {
    for (const text of chunks) {
      const [response] = await getClient().synthesizeSpeech(
        { input: { text }, voice, audioConfig: { audioEncoding: 'MP3' } },
        { timeout: TIMEOUT_MS },
      )
      buffers.push(Buffer.from(response.audioContent))
      onChunk?.(text.length)
    }
  } catch (error) {
    const code = CODES[error?.code] ?? 'AUDIO_PROVIDER_ERROR'
    log(`code=${code}`)
    throw new AppError(502, 'Text-to-speech request failed', undefined, code)
  }
  log('ok')
  return buffers
}
