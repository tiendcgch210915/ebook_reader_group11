import { audioMissing, audioReady, config, logAudioStatus } from '../../core/config.js'
import { AppError } from '../../core/errors.js'
import { prisma } from '../../core/prisma.js'
import { splitChunks } from './audio.chunks.js'
import {
  createProgress,
  finishStep,
  learnSpeed,
  planSteps,
  progressPercent,
} from './audio.progress.js'
import * as storage from './audio.storage.js'
import { buildSpeech, paragraphStarts } from './audio.text.js'
import { mergeMp3, mp3DurationSec } from './mp3.js'
import { synthesize } from './tts.google.js'

export const MAX_CHARS_PER_CHAPTER = 50_000
const MAX_RUNNING_JOBS = 2
const VN_OFFSET_MS = 7 * 60 * 60_000 // Asia/Ho_Chi_Minh has no daylight saving
const PRICE_USD_PER_MILLION = { default: 4, hd: 30 }

const bookFields = { id: true, title: true, author: true, coverUrl: true, language: true }
const chapterSelect = {
  id: true,
  chapterNo: true,
  title: true,
  content: true,
  book: { select: bookFields },
  audio: true,
}

const fail = (status, code, message) => new AppError(status, message, undefined, code)
const isVietnamese = (book) => book.language.toLowerCase() === 'vi'

async function loadChapter(id, select = chapterSelect) {
  const chapter = await prisma.chapter.findUnique({ where: { id }, select })
  if (!chapter) throw fail(404, 'NOT_FOUND', 'Chapter not found')
  return chapter
}

// none | pending | ready | failed | outdated. READY counts only while the chapter would still be
// read with exactly the same text (same hash); otherwise the file is outdated.
function trackState(track, speech) {
  if (!track) return 'none'
  if (track.status === 'PENDING') return 'pending'
  if (track.status === 'FAILED') return 'failed'
  return track.url && track.textHash === speech.hash ? 'ready' : 'outdated'
}

async function readyView({ id, chapterNo, title, book, audio }, speech) {
  return {
    status: 'READY',
    url: await storage.signedUrl(audio.url),
    durationSec: audio.durationSec,
    voice: audio.voice,
    paragraphStarts: paragraphStarts(speech.text, audio.durationSec),
    book,
    chapter: { id, chapterNo, title },
  }
}

export async function getAudio(chapterId) {
  const chapter = await loadChapter(chapterId)
  const unavailable = (reason, canGenerate = false) => ({
    status: 'UNAVAILABLE',
    reason,
    canGenerate,
    language: chapter.book.language,
  })
  if (!audioReady) return unavailable('NOT_CONFIGURED')
  if (!isVietnamese(chapter.book)) return unavailable('LANGUAGE_UNSUPPORTED')
  const speech = buildSpeech(chapter)
  const state = trackState(chapter.audio, speech)
  if (state === 'pending') return pendingView(chapterId)
  if (state === 'ready') return readyView(chapter, speech)
  const canGenerate = speech.paragraphs.length > 0 && speech.chars <= MAX_CHARS_PER_CHAPTER
  return unavailable(state.toUpperCase(), canGenerate) // NONE | FAILED | OUTDATED
}

// ---- Daily limit --------------------------------------------------------------------------

// 00:00 today in Asia/Ho_Chi_Minh (UTC+7), as a Date.
export function startOfTodayVn(now = Date.now()) {
  const local = new Date(now + VN_OFFSET_MS)
  const midnight = Date.UTC(local.getUTCFullYear(), local.getUTCMonth(), local.getUTCDate())
  return new Date(midnight - VN_OFFSET_MS)
}

// Characters of tracks (re)generated today. A same-day regeneration overwrites its row, so the
// first attempt's characters drop out and the total slightly undercounts what Google billed.
async function usedToday() {
  const { _sum } = await prisma.audioTrack.aggregate({
    where: { createdAt: { gte: startOfTodayVn() } },
    _sum: { chars: true },
  })
  return _sum.chars ?? 0
}

// ---- Claims and the job queue ---------------------------------------------------------------

// Claims (check → upsert → enqueue) run one at a time, so two clicks on the same chapter can't
// both pass the checks, and two chapters can't both squeeze under the daily limit.
let claimTail = Promise.resolve()
function exclusive(task) {
  const run = claimTail.then(task)
  claimTail = run.catch(() => {})
  return run
}

const jobs = new Map() // chapterId → { queued, progress } of its queued or running job (one each)
const failures = new Map() // chapterId → { code, at } of the last failure, for the admin page
const waiting = []
let running = 0
let recovery = Promise.resolve()

function enqueue(chapterId) {
  if (jobs.has(chapterId)) return
  const job = { queued: true, progress: null }
  jobs.set(chapterId, job)
  runQueued(chapterId, job).finally(() => jobs.delete(chapterId))
}

// Progress of the chapter's job: 0–99 (see audio.progress.js), and whether it still waits for a
// free slot. progress is null when no job runs in this process (a stale PENDING row).
function jobProgress(chapterId) {
  const job = jobs.get(chapterId)
  if (!job) return { progress: null, queued: false }
  return {
    progress: job.progress ? progressPercent(job.progress, Date.now()) : 0,
    queued: job.queued,
  }
}

function pendingView(chapterId) {
  return { status: 'PENDING', ...jobProgress(chapterId) }
}

async function runQueued(chapterId, job) {
  if (running < MAX_RUNNING_JOBS) running++
  else await new Promise((resolve) => waiting.push(resolve)) // the finishing job hands its slot over
  job.queued = false
  try {
    await runJob(chapterId, job)
  } finally {
    const next = waiting.shift()
    if (next) next()
    else running--
  }
}

async function runJob(chapterId, job) {
  const started = Date.now()
  let uploaded
  try {
    const chapter = await prisma.chapter.findUnique({
      where: { id: chapterId },
      select: chapterSelect,
    })
    const track = chapter?.audio
    if (track?.status !== 'PENDING') return // chapter or claim deleted meanwhile
    // Use the text as it is now; if an admin edited the chapter since the claim, this is newer.
    const speech = buildSpeech(chapter)
    const chunks = splitChunks(speech.text)
    job.progress = createProgress(planSteps(chunks, track.voice), Date.now())
    const buffers = await synthesize(chunks, track.voice, {
      chapterId,
      // A finished request is a real checkpoint, and teaches the estimate this voice's speed.
      onChunk: (chars) => learnSpeed(track.voice, chars, finishStep(job.progress, Date.now())),
    })
    let mp3
    let durationSec
    try {
      mp3 = mergeMp3(buffers)
      durationSec = Math.round(mp3DurationSec(mp3))
    } catch {
      durationSec = 0
    }
    if (!durationSec) throw fail(502, 'AUDIO_PROVIDER_ERROR', 'Text-to-speech returned no audio')

    const name = storage.objectName(chapterId, speech.hash)
    try {
      await storage.save(name, mp3)
    } catch {
      throw fail(502, 'AUDIO_STORAGE_ERROR', 'Could not upload the audio file')
    }
    uploaded = name
    const { count } = await prisma.audioTrack.updateMany({
      where: { chapterId, status: 'PENDING' },
      data: { status: 'READY', url: name, durationSec, textHash: speech.hash, chars: speech.chars },
    })
    if (!count) {
      await storage.remove(name).catch(() => {}) // the chapter was deleted while generating
      return
    }
    uploaded = undefined
    if (track.url && track.url !== name)
      await storage
        .remove(track.url)
        .catch(() => console.warn(`[audio] could not remove ${track.url}`))
    console.log(
      `[audio] job chapter=${chapterId} ready durationSec=${durationSec} ms=${Date.now() - started}`,
    )
  } catch (error) {
    const code =
      error instanceof AppError && error.code.startsWith('AUDIO_')
        ? error.code
        : 'AUDIO_GENERATION_FAILED'
    failures.set(chapterId, { code, at: new Date().toISOString() })
    console.error(`[audio] job chapter=${chapterId} failed code=${code} ms=${Date.now() - started}`)
    await prisma.audioTrack
      .updateMany({ where: { chapterId, status: 'PENDING' }, data: { status: 'FAILED' } })
      .catch(() => console.error(`[audio] could not mark chapter=${chapterId} FAILED`))
    if (uploaded) await storage.remove(uploaded).catch(() => {})
  }
}

// Rows still PENDING at start belong to jobs that died with the previous process.
async function recoverInterrupted() {
  const stuck = await prisma.audioTrack.findMany({
    where: { status: 'PENDING' },
    select: { chapterId: true },
  })
  if (!stuck.length) return
  const chapterIds = stuck.map((track) => track.chapterId)
  await prisma.audioTrack.updateMany({
    where: { chapterId: { in: chapterIds }, status: 'PENDING' },
    data: { status: 'FAILED' },
  })
  const at = new Date().toISOString()
  for (const chapterId of chapterIds) failures.set(chapterId, { code: 'AUDIO_INTERRUPTED', at })
  console.warn(`[audio] ${chapterIds.length} interrupted job(s) marked FAILED (AUDIO_INTERRUPTED)`)
}

// Called once when the API loads the audio routes.
export function startAudio() {
  logAudioStatus()
  recovery = recoverInterrupted().catch((error) =>
    console.error(`[audio] startup recovery failed: ${error.name}`),
  )
}

// ---- Generate / delete ----------------------------------------------------------------------

export async function generate(chapterId, { voice = 'default', force = false } = {}) {
  await recovery
  return exclusive(async () => {
    const chapter = await loadChapter(chapterId)
    if (!audioReady) throw fail(503, 'AUDIO_NOT_CONFIGURED', 'Generated audio is not configured')
    const voiceName = voice === 'hd' ? config.TTS_VOICE_HD : config.TTS_VOICE
    if (!voiceName) throw fail(400, 'AUDIO_HD_NOT_CONFIGURED', 'The HD voice is not configured')
    if (!isVietnamese(chapter.book))
      throw fail(422, 'AUDIO_LANGUAGE_UNSUPPORTED', 'Generated audio is only for Vietnamese books')
    const speech = buildSpeech(chapter)
    if (!speech.paragraphs.length)
      throw fail(422, 'AUDIO_EMPTY_CHAPTER', 'This chapter has no text')
    if (speech.chars > MAX_CHARS_PER_CHAPTER)
      throw fail(413, 'AUDIO_TOO_LONG', 'This chapter is too long for generated audio')

    const state = trackState(chapter.audio, speech)
    if (state === 'ready' && !force) return readyView(chapter, speech)
    // A PENDING row without a job in this process is stale (its job died): claim it again.
    if (state === 'pending' && jobs.has(chapterId)) return pendingView(chapterId)
    if ((await usedToday()) + speech.chars > config.TTS_MAX_CHARS_PER_DAY)
      throw fail(429, 'AUDIO_DAILY_LIMIT', 'The daily text-to-speech limit has been reached')

    // The old url stays until the new file is saved, so its object can be removed afterwards.
    const claim = {
      status: 'PENDING',
      voice: voiceName,
      chars: speech.chars,
      textHash: speech.hash,
      createdAt: new Date(),
      durationSec: null,
    }
    await prisma.audioTrack.upsert({
      where: { chapterId },
      create: { chapterId, ...claim },
      update: claim,
    })
    failures.delete(chapterId)
    enqueue(chapterId)
    return pendingView(chapterId)
  })
}

export async function removeAudio(chapterId) {
  await recovery
  return exclusive(async () => {
    const { audio: track } = await loadChapter(chapterId, { id: true, audio: true })
    if (!track) return
    if (track.status === 'PENDING' && jobs.has(chapterId))
      throw fail(409, 'AUDIO_BUSY', 'Audio for this chapter is being generated')
    await prisma.audioTrack.delete({ where: { chapterId } })
    failures.delete(chapterId)
    if (!track.url || !audioReady) return
    try {
      await storage.remove(track.url)
    } catch {
      throw fail(502, 'AUDIO_STORAGE_ERROR', 'The record was deleted but its file was not')
    }
  })
}

// ---- Admin list -----------------------------------------------------------------------------

export async function listAdmin({ search, bookId, status, page, limit }) {
  // Treat characters that PostgreSQL LIKE uses as wildcards as part of the title.
  const title = { contains: search?.replace(/[\\%_]/g, '\\$&'), mode: 'insensitive' }
  const chapters = await prisma.chapter.findMany({
    where: {
      ...(bookId !== undefined && { bookId }),
      ...(search && { OR: [{ title }, { book: { title } }] }),
    },
    orderBy: [{ book: { title: 'asc' } }, { bookId: 'asc' }, { chapterNo: 'asc' }],
    select: {
      id: true,
      chapterNo: true,
      title: true,
      content: true,
      book: { select: { id: true, title: true, language: true } },
      audio: true,
    },
  })
  const rows = chapters.map((chapter) => {
    const speech = buildSpeech(chapter)
    const state = trackState(chapter.audio, speech)
    const failure = state === 'failed' && failures.get(chapter.id)
    return {
      chapterId: chapter.id,
      chapterNo: chapter.chapterNo,
      chapterTitle: chapter.title,
      bookId: chapter.book.id,
      bookTitle: chapter.book.title,
      language: chapter.book.language,
      chars: speech.chars, // what generating it now would cost
      status: state,
      voice: chapter.audio?.voice ?? null,
      durationSec: chapter.audio?.durationSec ?? null,
      createdAt: chapter.audio?.createdAt ?? null,
      ...(state === 'pending' && jobProgress(chapter.id)),
      ...(failure && { errorCode: failure.code }),
    }
  })
  const matching = status ? rows.filter((row) => row.status === status) : rows
  return {
    items: matching.slice((page - 1) * limit, page * limit),
    page,
    limit,
    total: matching.length,
    meta: {
      configured: audioReady,
      missing: audioMissing,
      usedToday: await usedToday(),
      dailyLimit: config.TTS_MAX_CHARS_PER_DAY,
      maxCharsPerChapter: MAX_CHARS_PER_CHAPTER,
      voices: { default: config.TTS_VOICE, hd: config.TTS_VOICE_HD ?? null },
      priceUsdPerMillion: PRICE_USD_PER_MILLION,
    },
  }
}
