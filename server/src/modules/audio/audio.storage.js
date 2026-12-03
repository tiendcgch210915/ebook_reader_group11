import { Storage } from '@google-cloud/storage'
import { config } from '../../core/config.js'

// The bucket stays private: clients only ever get short-lived V4 signed URLs.
const SIGNED_URL_TTL_MS = 6 * 60 * 60_000
// Hand out a cached URL only while it still has this long to live, so a browser that keeps
// READY data for 30 minutes never receives a URL that is about to expire.
const SIGNED_URL_MIN_LEFT_MS = 60 * 60_000

let storage
const bucket = () => (storage ??= new Storage()).bucket(config.GCS_BUCKET)

// Reusing a signed URL lets the browser's HTTP cache (private, max-age=86400) work across plays.
const signed = new Map()

export const objectName = (chapterId, hash) => `audio/${chapterId}-${hash.slice(0, 12)}.mp3`

export async function save(name, buffer) {
  signed.delete(name)
  await bucket()
    .file(name)
    .save(buffer, {
      contentType: 'audio/mpeg',
      metadata: { cacheControl: 'private, max-age=86400' },
      resumable: false,
    })
}

export async function remove(name) {
  signed.delete(name)
  await bucket().file(name).delete({ ignoreNotFound: true })
}

export async function signedUrl(name) {
  const cached = signed.get(name)
  if (cached && cached.expires - Date.now() > SIGNED_URL_MIN_LEFT_MS) return cached.url
  const expires = Date.now() + SIGNED_URL_TTL_MS
  const [url] = await bucket().file(name).getSignedUrl({ version: 'v4', action: 'read', expires })
  signed.set(name, { url, expires })
  return url
}

// For scripts/audio-tools.js
export async function list(prefix) {
  const [files] = await bucket().getFiles({ prefix })
  return files.map(({ name, metadata }) => ({
    name,
    size: Number(metadata.size ?? 0),
    createdAt: new Date(metadata.timeCreated),
  }))
}

export async function download(name, destination) {
  await bucket().file(name).download({ destination })
}
