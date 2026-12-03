import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { audioMissing, audioReady } from '../src/core/config.js'
import { prisma } from '../src/core/prisma.js'
import { download, list, remove } from '../src/modules/audio/audio.storage.js'

// npm run audio:prune --prefix server            → liệt kê file audio/ không còn bản ghi nào trỏ tới
// npm run audio:prune --prefix server -- --yes   → liệt kê rồi xóa các file đó
// npm run audio:backup --prefix server           → tải mọi MP3 đang được audio_tracks tham chiếu
//                                                  về server/backups/audio/ (kèm manifest.json)
// Xóa sách/chương chỉ xóa dòng audio_tracks (cascade), không xóa file trên GCS → dùng prune.

const PREFIX = 'audio/'
// A running job uploads its MP3 a moment before the row points to it; skip files that new.
const MIN_AGE_MS = 60_000
const backupDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../backups/audio')

const [command, ...flags] = process.argv.slice(2)
const kb = (bytes) => `${Math.round(bytes / 1024)} KB`

async function referencedTracks() {
  return prisma.audioTrack.findMany({
    where: { url: { not: null } },
    orderBy: { chapterId: 'asc' },
    select: {
      chapterId: true,
      url: true,
      status: true,
      voice: true,
      durationSec: true,
      chars: true,
      textHash: true,
      chapter: { select: { chapterNo: true, title: true, book: { select: { title: true } } } },
    },
  })
}

async function prune() {
  const files = await list(PREFIX) // list first: anything uploaded after this is never touched
  const referenced = new Set((await referencedTracks()).map((track) => track.url))
  const cutoff = Date.now() - MIN_AGE_MS
  const orphans = files.filter((file) => !referenced.has(file.name))
  const ready = orphans.filter((file) => file.createdAt.getTime() < cutoff)

  console.log(`${files.length} file trong ${PREFIX}, ${referenced.size} được tham chiếu.`)
  if (!orphans.length) return console.log('Không có file mồ côi.')
  for (const file of orphans) {
    const note = ready.includes(file) ? '' : ' (vừa tạo < 1 phút — bỏ qua lần này)'
    console.log(`  ${file.name}  ${kb(file.size)}  ${file.createdAt.toISOString()}${note}`)
  }
  if (!flags.includes('--yes'))
    return console.log(`Chạy lại với -- --yes để xóa ${ready.length} file.`)

  for (const file of ready) await remove(file.name)
  console.log(`Đã xóa ${ready.length} file.`)
}

async function backup() {
  const tracks = await referencedTracks()
  fs.mkdirSync(backupDir, { recursive: true })
  const sizes = new Map((await list(PREFIX)).map((file) => [file.name, file.size]))
  const manifest = []
  let downloaded = 0
  for (const track of tracks) {
    const file = path.basename(track.url)
    const destination = path.join(backupDir, file)
    const size = sizes.get(track.url)
    if (size === undefined) {
      console.warn(`  thiếu trên GCS: ${track.url} (chương ${track.chapterId})`)
      continue
    }
    if (!fs.existsSync(destination) || fs.statSync(destination).size !== size) {
      await download(track.url, destination)
      downloaded++
    }
    manifest.push({
      file,
      chapterId: track.chapterId,
      book: track.chapter.book.title,
      chapterNo: track.chapter.chapterNo,
      chapterTitle: track.chapter.title,
      status: track.status,
      voice: track.voice,
      durationSec: track.durationSec,
      chars: track.chars,
      textHash: track.textHash,
    })
  }
  fs.writeFileSync(path.join(backupDir, 'manifest.json'), JSON.stringify(manifest, null, 2) + '\n')
  console.log(
    `Đã sao lưu ${manifest.length} file (${downloaded} file mới tải) vào ${path.relative(process.cwd(), backupDir)}.`,
  )
}

const commands = { prune, backup }

try {
  if (!commands[command]) {
    console.error('Dùng: node scripts/audio-tools.js prune [--yes] | backup')
    process.exitCode = 1
  } else if (!audioReady) {
    console.error(`Audio chưa cấu hình (thiếu: ${audioMissing.join(', ')}).`)
    process.exitCode = 1
  } else {
    await commands[command]()
  }
} finally {
  await prisma.$disconnect()
}
