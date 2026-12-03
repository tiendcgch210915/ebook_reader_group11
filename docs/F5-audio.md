# F5 — Nghe sách (Audio)

## 1. Tổng quan

Người dùng đã đăng nhập nghe được mọi chương ngay trong trang đọc. Lần bấm **Nghe** đầu tiên của một chương chưa có audio hợp lệ sẽ gọi Google Cloud Text-to-Speech (giọng WaveNet tiếng Việt), lưu MP3 vào Google Cloud Storage (bucket riêng tư) và ghi vào bảng `audio_tracks`; mọi lần nghe sau, của bất kỳ ai, dùng lại đúng file đó.
Trình phát có phát/dừng, ±15 giây, tua, tốc độ, nghe tiếp ở giây đã dừng, tô sáng (ước lượng) đoạn đang đọc và tự sang chương sau. Khi không dùng được audio của Google, trình phát đọc bằng giọng của thiết bị (Web Speech API). Admin quản lý ở `/admin/audio`.

| File | Vai trò |
| --- | --- |
| `server/src/core/config.js` | Đọc `TTS_VOICE_HD`, đổi `GOOGLE_APPLICATION_CREDENTIALS` tương đối thành tuyệt đối, xuất `audioReady`, `audioMissing`, `logAudioStatus()` |
| `server/src/modules/audio/audio.routes.js` | Khai báo 5 route, gắn `requireAuth`/`requireRole('ADMIN')`, `validate()`, giới hạn 20 POST/giờ/người |
| `server/src/modules/audio/audio.controller.js`, `audio.schemas.js` | Đọc `req.valid` (Zod, thông báo là khóa i18n `audio:validation.*`), gọi service, trả mã HTTP |
| `server/src/modules/audio/audio.service.js` | Trạng thái track, `generate()`, hàng đợi, khôi phục sau sự cố, giới hạn ngày, danh sách admin |
| `server/src/modules/audio/audio.text.js`, `audio.chunks.js` | `buildSpeech()` (văn bản sẽ đọc, `hash`, `chars`), `paragraphStarts()`; cắt chunk ≤ 4.500 byte UTF-8 |
| `server/src/modules/audio/tts.google.js` | Gọi `synthesizeSpeech` từng chunk, đổi lỗi gRPC thành mã `AUDIO_PROVIDER_*` |
| `server/src/modules/audio/mp3.js` | Ghép MP3 các chunk, tính thời lượng theo frame |
| `server/src/modules/audio/audio.storage.js` | Lưu, xóa, ký URL V4 cho object trên GCS |
| `server/src/modules/audio/test/*.test.js` | Kiểm thử `node:test` cho văn bản, chunk, MP3 (`npm run test:audio`) |
| `server/scripts/audio-tools.js` | `npm run audio:prune` (dọn file mồ côi), `npm run audio:backup` (sao lưu MP3) |
| `client/src/features/audio/api.js` | TanStack Query: `useChapterAudio`, `useGenerateAudio`, hook cho admin |
| `client/src/features/audio/components/AudioPlayer.jsx` | Thanh phát cố định ở cuối màn hình, máy trạng thái của trình phát |
| `components/Mp3Player.jsx`, `DevicePlayer.jsx`, `hooks/useDeviceVoice.js` | Điều khiển MP3 (nghe tiếp, khôi phục URL hết hạn, Media Session); đọc bằng giọng thiết bị từng đoạn `data-p` |
| `client/src/features/audio/hooks/useParagraphHighlight.js` | Gắn `data-audio-active`, cuộn theo chữ |
| `client/src/features/audio/pages/AdminAudioPage.jsx` | Trang admin `/admin/audio` |
| `client/src/features/audio/locales/{en,vi}.json` | Chuỗi giao diện và bản dịch mọi mã `AUDIO_*` |

## 2. Cách hoạt động

### 2a. Lần bấm Nghe đầu tiên

```mermaid
sequenceDiagram
    autonumber
    actor U as Người đọc
    participant P as AudioPlayer
    participant API as API Express
    participant Q as Hàng đợi trong tiến trình
    participant TTS as Google TTS
    participant GCS as Cloud Storage
    participant DB as PostgreSQL
    P->>API: GET /api/chapters/:id/audio
    API-->>P: 404 AUDIO_NOT_FOUND, reason NONE, canGenerate true
    U->>P: Bấm Nghe
    P->>API: POST /api/chapters/:id/audio
    API->>DB: upsert audio_tracks: PENDING, voice, chars, textHash, createdAt
    API->>Q: enqueue(chapterId)
    API-->>P: 202 PENDING, progress 0
    loop mỗi giây, đến khi tiến độ đứng yên 2 phút
        P->>API: GET /api/chapters/:id/audio
        API-->>P: 200 PENDING, progress 0–99
    end
    Q->>TTS: synthesizeSpeech cho từng chunk, theo thứ tự (mỗi chunk xong là một mốc tiến độ)
    TTS-->>Q: MP3 của từng chunk
    Q->>Q: mergeMp3 và mp3DurationSec
    Q->>GCS: lưu audio/id-hash12.mp3
    Q->>DB: READY, url = tên object, durationSec
    P->>API: GET /api/chapters/:id/audio
    API-->>P: 200 READY, URL ký V4, durationSec, paragraphStarts
    P->>GCS: tải và phát MP3
```

### 2b. Những lần nghe sau

```mermaid
sequenceDiagram
    participant P as AudioPlayer
    participant API as API Express
    participant GCS as Cloud Storage
    P->>API: GET /api/chapters/:id/audio
    API->>API: READY và textHash khớp nội dung hiện tại?
    API-->>P: 200 READY, URL ký V4 hạn 6 giờ
    P->>GCS: GET với Range, preload metadata
    GCS-->>P: 206 Partial Content, audio/mpeg
    P->>GCS: GET với Range khi tua hoặc phát tiếp
    GCS-->>P: 206 Partial Content
    Note over P,GCS: Trình duyệt tải thẳng từ GCS, API không chuyển tiếp byte nào
```

### 2c. Trạng thái của một bản audio

```mermaid
stateDiagram-v2
    state "Chưa có" as missing
    state "Lỗi thời" as stale
    [*] --> missing
    missing --> PENDING: Nghe lần đầu hoặc admin Tạo
    PENDING --> READY: job xong
    PENDING --> FAILED: lỗi TTS, GCS hoặc máy chủ khởi động lại
    FAILED --> PENDING: Nghe hoặc admin Tạo lại
    READY --> stale: nội dung chương đổi, textHash khác
    stale --> PENDING: Nghe hoặc admin Tạo
    READY --> PENDING: admin Tạo lại với force
    READY --> missing: admin Xóa
    FAILED --> missing: admin Xóa
```

`outdated` không phải giá trị trong cột `status`: đó là bản READY có `textHash` khác hash của văn bản hiện tại. Khi tạo lại, URL cũ được giữ tới khi file mới lưu xong, sau đó object cũ bị xóa nếu tên khác.

### 2d. Khi nào trình phát dùng giọng thiết bị

```mermaid
flowchart TD
    A["GET /chapters/:id/audio"] --> B{"Kết quả"}
    B -- "200 READY" --> MP3["Phát MP3"]
    B -- "200 PENDING" --> PREP["Thanh tiến độ có phần trăm, hỏi lại mỗi giây"]
    B -- "404, canGenerate true" --> IDLE["Nút Nghe"]
    B -- "404, canGenerate false" --> DEV["Giọng thiết bị kèm lý do"]
    B -- "lỗi mạng" --> ERR["ErrorBox và Thử lại"]
    IDLE -- "bấm Nghe" --> POST["POST /chapters/:id/audio"]
    POST -- "202 hoặc 200" --> PREP
    POST -- "413, 422, 429, 503" --> DEV
    PREP -- "READY" --> MP3
    PREP -- "FAILED hoặc tiến độ đứng yên 2 phút" --> DEV
    MP3 -- "lỗi audio sau một lần lấy lại URL" --> DEV
    DEV --> V{"Có giọng cho ngôn ngữ của sách?"}
    V -- "có" --> SPEAK["Đọc từng đoạn data-p"]
    V -- "không" --> NOVOICE["Thiết bị không có giọng đọc cho ngôn ngữ này"]
```

### 2e. Admin tạo hàng loạt với giới hạn ngày

```mermaid
sequenceDiagram
    actor A as Admin
    participant UI as AdminAudioPage
    participant API as API Express
    participant Q as Hàng đợi
    A->>UI: Chọn chương, bấm Tạo các chương đã chọn
    UI->>UI: Cộng ký tự, ước tính chi phí, tính đã dùng sau khi tạo
    alt vượt TTS_MAX_CHARS_PER_DAY
        UI-->>A: Nút Tạo bị khóa, nêu số ký tự vượt
    else trong giới hạn
        loop từng chương, lần lượt
            UI->>API: POST /admin/chapters/:id/audio
            alt server còn hạn mức
                API->>Q: enqueue
                API-->>UI: 202 PENDING
            else hết hạn mức
                API-->>UI: 429 AUDIO_DAILY_LIMIT, hiện dưới dòng đó
            end
        end
        loop mỗi 3 giây khi còn dòng đang tạo
            UI->>API: GET /admin/audio
        end
    end
```

## 3. API và biến môi trường

| Phương thức | Đường dẫn (sau `/api`) | Quyền | Thành công | Lỗi |
| --- | --- | --- | --- | --- |
| GET | `/chapters/:id/audio` | đăng nhập | 200 READY, 200 PENDING kèm `progress`, `queued`, 404 `AUDIO_NOT_FOUND` kèm `reason`, `canGenerate`, `language` | 400 `VALIDATION_ERROR`, 401, 404 `NOT_FOUND` |
| POST (mới) | `/chapters/:id/audio` | đăng nhập, 20 lần/giờ/người | 202 PENDING, 200 READY | 400, 401, 404, 413 `AUDIO_TOO_LONG`, 422 `AUDIO_LANGUAGE_UNSUPPORTED` hoặc `AUDIO_EMPTY_CHAPTER`, 429 `AUDIO_DAILY_LIMIT` hoặc `RATE_LIMITED`, 503 `AUDIO_NOT_CONFIGURED` |
| GET | `/admin/audio?bookId&status&page&limit` | ADMIN | 200 `{ items, page, limit, total, meta }` | 400, 401, 403 |
| POST | `/admin/chapters/:id/audio`, body `{ voice?, force? }` | ADMIN | 202 PENDING, 200 READY | như POST trên, thêm 400 `AUDIO_HD_NOT_CONFIGURED` |
| DELETE (mới) | `/admin/chapters/:id/audio` | ADMIN | 204 | 401, 403, 404, 409 `AUDIO_BUSY`, 502 `AUDIO_STORAGE_ERROR` |

GET luôn có `Cache-Control: no-store`. Khi PENDING, GET và POST trả thêm `progress` (0–99, ước lượng; `null` nếu tiến trình này không chạy job đó) và `queued` (`true` khi job còn chờ vì đã có 2 job chạy); danh sách admin có hai trường này ở các dòng đang tạo. Thân lỗi giữ dạng `{ message, code, errors? }` của F1. Client đọc `reason`, `canGenerate`, `language` của phản hồi 404 từ `error.body` (`apiFetch` giữ cả thân lỗi JSON trên `ApiError`). Mã lỗi của job (hiện ở trang admin): `AUDIO_PROVIDER_DENIED`, `AUDIO_PROVIDER_QUOTA`, `AUDIO_PROVIDER_INVALID`, `AUDIO_PROVIDER_ERROR`, `AUDIO_STORAGE_ERROR`, `AUDIO_INTERRUPTED`, `AUDIO_GENERATION_FAILED`.

| Biến | Bắt buộc | Ý nghĩa |
| --- | --- | --- |
| `GOOGLE_APPLICATION_CREDENTIALS` | để bật audio | Đường dẫn file khóa service account; đường dẫn tương đối tính từ `server/` |
| `GCS_BUCKET` | để bật audio | Tên bucket riêng tư chứa MP3 |
| `TTS_VOICE` | không, mặc định `vi-VN-Wavenet-A` | Giọng khi người dùng bấm Nghe |
| `TTS_VOICE_HD` | không | Giọng HD admin chọn được; để trống thì không có lựa chọn HD |
| `TTS_MAX_CHARS_PER_DAY` | không, mặc định `100000` | Tổng `chars` của các track tạo trong ngày (giờ Việt Nam) |

Thiếu file khóa hoặc `GCS_BUCKET` thì máy chủ vẫn chạy, in `Audio: disabled (…)` và trình phát dùng giọng thiết bị.

## 4. Code chính

**S1 — văn bản sẽ đọc** (`audio.text.js`). `paragraphs` được tách giống hệt `ChapterReader` (`\n\s*\n`), nên `paragraphs[i]` chính là `<p data-p={i}>`. Hash tính trên đúng chuỗi gửi Google, nên đổi một chữ, đổi tiêu đề hay số chương đều làm bản cũ thành lỗi thời.

```js
export function buildSpeech({ chapterNo, title, content }) {
  const paragraphs = splitParagraphs(content)
  const name = String(title ?? '')
    .normalize('NFC')
    .trim()
  const heading = name
    ? `Chương ${chapterNo}. ${name}${PUNCTUATION_END.test(name) ? '' : '.'}`
    : `Chương ${chapterNo}.`
  const text = [heading, ...paragraphs.map(endSentence)].join('\n\n')
```

**S2 — chunk** (`audio.chunks.js`). Google nhận tối đa 5.000 byte mỗi yêu cầu, ta chừa còn 4.500. Đoạn văn được gộp nguyên vẹn; đoạn quá dài mới cắt theo câu, rồi theo khoảng trắng, cuối cùng theo grapheme, nên không bao giờ cắt giữa một chữ hay ký tự nhiều byte.

```js
const levels = [
  (text) => text.split(SENTENCE_BREAK),
  (text) => text.split(/\s+/),
  (text) => Array.from(graphemes.segment(text), ({ segment }) => segment),
]
const separators = [' ', ' ', '']
```

`fit(text, maxBytes, level)` chỉ xuống cấp tiếp theo khi phần đó vẫn quá 4.500 byte, rồi `pack()` gộp tham lam các phần nhỏ lại bằng `separators[level]`.

**S3 — gọi Google** (`tts.google.js`). Client được tạo một lần khi cần (sau khi `config.js` đã đổi đường dẫn khóa thành tuyệt đối). Các chunk gọi tuần tự để giữ thứ tự âm thanh; lỗi gRPC (3, 7, 8) thành mã riêng, log chỉ có id chương, số chunk, số ký tự, thời gian và mã.

```js
  const buffers = []
  try {
    for (const text of chunks) {
      const [response] = await getClient().synthesizeSpeech(
        { input: { text }, voice, audioConfig: { audioEncoding: 'MP3' } },
        { timeout: TIMEOUT_MS },
      )
      buffers.push(Buffer.from(response.audioContent))
    }
  } catch (error) {
    const code = CODES[error?.code] ?? 'AUDIO_PROVIDER_ERROR'
    log(`code=${code}`)
    throw new AppError(502, 'Text-to-speech request failed', undefined, code)
  }
```

**S4 — ghép MP3** (`mp3.js`). Nếu một chunk mở đầu bằng frame Xing/Info/VBRI, trình duyệt sẽ tin số frame trong đó và dừng ở cuối chunk đầu, nên mỗi chunk bỏ thẻ ID3v2 và frame đó rồi mới nối. `mp3DurationSec()` cộng `samples ÷ sampleRate` của từng frame; với MP3 của Google (MPEG-2 Layer III, 24 kHz, 64 kbps) kết quả khớp trình duyệt (840 s so với 840,48 s cho chương 4 chunk).

```js
function audioFrames(buffer) {
  const first = findFrame(buffer, id3v2Length(buffer))
  if (first === -1) throw new Error('MP3 chunk has no audio frames')
  const header = parseFrameHeader(buffer, first)
  const start = isInfoFrame(buffer, first, header) ? first + header.length : first
  const hasId3v1 =
    buffer.length - 128 >= start &&
    buffer.toString('latin1', buffer.length - 128, buffer.length - 125) === 'TAG'
  return buffer.subarray(start, hasId3v1 ? buffer.length - 128 : buffer.length)
}
```

**S5 — lưu trữ** (`audio.storage.js`). Bucket không công khai; cột `url` chỉ chứa tên object, URL đã ký (V4, 6 giờ) được tạo cục bộ bằng khóa riêng, không tốn lời gọi mạng. URL được dùng lại khi còn hơn 1 giờ, nhờ đó cache trình duyệt (`private, max-age=86400`) phát huy tác dụng giữa các lần nghe.

```js
export async function signedUrl(name) {
  const cached = signed.get(name)
  if (cached && cached.expires - Date.now() > SIGNED_URL_MIN_LEFT_MS) return cached.url
  const expires = Date.now() + SIGNED_URL_TTL_MS
  const [url] = await bucket().file(name).getSignedUrl({ version: 'v4', action: 'read', expires })
  signed.set(name, { url, expires })
  return url
}
```

**S6 — hàng đợi và chống trùng** (`audio.service.js`). Mọi lần "nhận việc" (kiểm tra → upsert → enqueue) chạy nối tiếp nhau, nên hai cú bấm đồng thời không cùng vượt qua kiểm tra (đã thử: 2 POST cùng lúc → 1 lần gọi TTS). `jobs` giữ tối đa một job cho mỗi chương; tối đa 2 job chạy cùng lúc, job xong nhường chỗ cho job đang chờ.

```js
let claimTail = Promise.resolve()
function exclusive(task) {
  const run = claimTail.then(task)
  claimTail = run.catch(() => {})
  return run
}
function enqueue(chapterId) {
  if (jobs.has(chapterId)) return
  jobs.set(
    chapterId,
    runQueued(chapterId).finally(() => jobs.delete(chapterId)),
  )
}
```

**S6 — khôi phục sau sự cố.** Hàng đợi nằm trong bộ nhớ, nên khi tiến trình chết (deploy, `node --watch`, crash) các dòng PENDING không còn ai xử lý. Lúc khởi động, chúng thành FAILED với mã `AUDIO_INTERRUPTED`; `generate()` chờ bước này xong mới nhận việc mới.

```js
  await prisma.audioTrack.updateMany({
    where: { chapterId: { in: chapterIds }, status: 'PENDING' },
    data: { status: 'FAILED' },
  })
  const at = new Date().toISOString()
  for (const chapterId of chapterIds) failures.set(chapterId, { code: 'AUDIO_INTERRUPTED', at })
```

**S6 — giới hạn ngày.** "Hôm nay" bắt đầu lúc 00:00 giờ Việt Nam (UTC+7, không có giờ mùa hè). Đã dùng = tổng `chars` của các dòng có `createdAt` từ mốc đó. Vì tạo lại trong cùng ngày ghi đè chính dòng đó (và Xóa bỏ luôn dòng), số này **đếm thiếu** so với số ký tự Google thực tính.

```js
export function startOfTodayVn(now = Date.now()) {
  const local = new Date(now + VN_OFFSET_MS)
  const midnight = Date.UTC(local.getUTCFullYear(), local.getUTCMonth(), local.getUTCDate())
  return new Date(midnight - VN_OFFSET_MS)
}
async function usedToday() {
  const { _sum } = await prisma.audioTrack.aggregate({
    where: { createdAt: { gte: startOfTodayVn() } },
    _sum: { chars: true },
  })
  return _sum.chars ?? 0
}
```

**S6 — tiến độ** (`audio.progress.js`). Job là chuỗi bước: mỗi chunk một yêu cầu TTS, cuối cùng là lưu file. Mỗi bước nặng bằng thời gian dự kiến của nó, tính từ tốc độ đo được (mặc định 4,5 ms mỗi ký tự, học dần theo từng giọng). Bước đã xong tính đủ, đó là các mốc thật. Bước đang chạy tính theo đồng hồ nhưng chậm dần sau 80% thời gian dự kiến, nên thanh không bao giờ vượt qua phần việc chưa làm. Kết quả từ 0 đến 99 và không bao giờ lùi; 100% chỉ có khi READY. Trình phát hỏi lại mỗi giây và chỉ bỏ cuộc (chuyển sang giọng thiết bị) khi tiến độ đứng yên 2 phút, nên chương dài vài phút vẫn chờ được.

**C2 — máy trạng thái của trình phát** (`lib/view.js`). Giao diện là hàm thuần của truy vấn GET và mutation POST, không có state tự đồng bộ: READY → MP3; đang POST hoặc PENDING → thanh tiến độ có phần trăm ("Đang chờ tới lượt…" khi job còn xếp hàng, "Sắp xong…" từ 90%); `canGenerate: false` → giọng thiết bị; job của chính trình phát này thất bại → giọng thiết bị. POST trả 413/422/429/503 cũng chuyển sang giọng thiết bị (xử lý ở đầu hàm).

```js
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
```

**C3 — giọng thiết bị** (`hooks/useDeviceVoice.js`). Mỗi đoạn `data-p` là một utterance; `onend` gọi đoạn kế tiếp. Dừng = `speechSynthesis.cancel()` và tăng `token`, nên callback của utterance bị hủy (lỗi `interrupted`/`canceled`) không làm gì; phát lại sẽ đọc lại đoạn đó từ đầu. Giọng là giọng đầu tiên có `lang` bắt đầu bằng ngôn ngữ của sách (đọc từ `<article lang>`).

```js
      const utterance = new SpeechSynthesisUtterance(paragraphs[from].textContent)
      utterance.voice = voice
      utterance.lang = voice.lang
      utterance.rate = rateOverride ?? rate
      utterance.onend = () => {
        if (current === token) speak(from + 1)
      }
      utterance.onerror = (event) => {
        if (current !== token || event.error === 'interrupted' || event.error === 'canceled') return
        setSpeaking(false)
      }
```

**C4 — tô sáng và theo dõi chữ** (`hooks/useParagraphHighlight.js`). Đoạn đang đọc là `paragraphAt(paragraphStarts, currentTime)` (MP3) hoặc đoạn đang nói (giọng thiết bị). Hiệu ứng cleanup bảo đảm chỉ một `article [data-p]` có `data-audio-active`; CSS chỉ đổi nền và `box-shadow` nên bố cục (và vị trí đọc của F4) không xê dịch. Chỉ cuộn khi đang phát, để không tranh với việc F4 khôi phục vị trí lúc mở trang.

```js
  useEffect(() => {
    if (active == null || active < 0) return
    const paragraph = findParagraph(active)
    if (!paragraph) return
    paragraph.setAttribute('data-audio-active', 'true')
    return () => paragraph.removeAttribute('data-audio-active')
  }, [active])

  useEffect(() => {
    if (!follow || !playing || active == null || active < 0) return
    const paragraph = findParagraph(active)
    if (!paragraph || !isOffScreen(paragraph, barRef.current)) return
    paragraph.scrollIntoView({ block: 'center', behavior: reducedMotion() ? 'auto' : 'smooth' })
  }, [active, follow, playing, barRef])
```

**C5 — sang chương sau** (`components/AudioPlayer.jsx`, `lib/prefs.js`). Hết chương (sự kiện `ended` hoặc đoạn cuối của giọng thiết bị) thì xóa vị trí đã lưu, ghi mốc thời gian vào `sessionStorage` rồi gọi `onEnded` (ReaderPage chuyển chương). Trình phát của chương mới thấy mốc còn dưới 15 giây thì tự phát, tạo audio trước nếu chưa có; ở chương cuối `onEnded` không làm gì nên phát dừng lại.

```js
  function finish() {
    clearPosition(chapterId)
    clearParagraph(chapterId)
    markAutoplay()
    onEnded?.()
  }

  useEffect(() => {
    if (!intent || view.kind !== 'idle' || requested.current) return
    requested.current = true
    generate.mutate(chapterId)
  }, [intent, view.kind, generate, chapterId])
```

## 5. Chi phí, xử lý sự cố, triển khai, hạn chế

### Chi phí và giới hạn

- Google tính tiền theo ký tự gửi đi, kể cả khoảng trắng và dòng "Chương N. Tiêu đề." Trang admin ước tính `ký tự ÷ 1.000.000 × giá`, với giá cấu hình sẵn: 4 USD/triệu ký tự cho giọng mặc định, 30 USD/triệu cho giọng HD. Google trừ hạn mức miễn phí hằng tháng (theo loại giọng, xem trang giá Text-to-Speech) trước khi tính tiền; ứng dụng không theo dõi hạn mức đó.
- Toàn bộ dữ liệu mẫu khoảng 78.000 ký tự: khoảng 0,31 USD với giọng mặc định, 2,34 USD với giọng HD, mỗi chương chỉ tạo một lần.
- `TTS_MAX_CHARS_PER_DAY` áp dụng chung cho người dùng và admin; chương dài hơn 50.000 ký tự không bao giờ được gửi đi (413). Một người dùng tối đa 20 POST mỗi giờ. Khi kiểm thử, chương khoảng 1.900 ký tự tạo trong 5–17 giây, chương 12.200 ký tự (4 chunk) khoảng 53 giây.

### Xử lý sự cố

| Dấu hiệu | Nguyên nhân thường gặp | Cách xử lý |
| --- | --- | --- |
| `AUDIO_PROVIDER_DENIED` (PERMISSION_DENIED) | Chưa bật Cloud Text-to-Speech API, project chưa gắn billing, hoặc service account thiếu quyền | Bật API, gắn billing, kiểm tra service account; bucket cần quyền tạo/đọc/xóa object |
| `AUDIO_PROVIDER_QUOTA` (RESOURCE_EXHAUSTED) | Vượt quota theo phút/ngày của Google | Chờ rồi thử lại, hoặc xin tăng quota trong Google Cloud Console |
| `AUDIO_PROVIDER_INVALID` | Tên giọng sai, hoặc yêu cầu quá dài | Kiểm tra `TTS_VOICE`/`TTS_VOICE_HD` (đúng dạng `vi-VN-…`) |
| URL ký trả 403 | URL hết hạn (6 giờ), chữ ký bị sửa, đồng hồ máy chủ lệch | Trình phát tự lấy URL mới một lần và phát tiếp ở cùng giây; kiểm tra giờ hệ thống của máy chủ |
| Audio không tự phát | Trình duyệt chặn autoplay khi trang chưa có tương tác | Trình phát chỉ hiện nút Phát; người dùng bấm là được |
| "Thiết bị không có giọng đọc cho ngôn ngữ này" | Máy chưa cài giọng tiếng Việt | Windows: Cài đặt → Thời gian và ngôn ngữ → Giọng nói → thêm Tiếng Việt; macOS/iOS: Trợ năng → Nội dung được đọc → Giọng; Android: cài dữ liệu tiếng Việt cho Google TTS. Edge có sẵn giọng Online (Natural) tiếng Việt |

### Triển khai trên Render

1. **Environment → Secret Files**: tải file khóa service account lên với tên `gcp-key.json`; Render gắn file ở `/etc/secrets/gcp-key.json`.
2. Đặt biến môi trường: `GOOGLE_APPLICATION_CREDENTIALS=/etc/secrets/gcp-key.json`, `GCS_BUCKET`, `TTS_VOICE`, `TTS_VOICE_HD` (nếu dùng), `TTS_MAX_CHARS_PER_DAY`.
3. Chạy **một** instance: hàng đợi và chống trùng nằm trong bộ nhớ tiến trình. Mỗi lần deploy sẽ biến job đang chạy thành `AUDIO_INTERRUPTED`.
4. Ổ đĩa của Render không bền, nên chạy `npm run audio:backup --prefix server` trên máy dev (file vào `server/backups/audio/`, đã ignore) trước khi hết tín dụng Google Cloud.
5. Định kỳ chạy `npm run audio:prune --prefix server -- --yes` để xóa file của sách/chương đã xóa (xóa sách chỉ cascade các dòng, không xóa file). Prune bỏ qua file mới tạo dưới 1 phút để không đụng job đang lưu.

### Hạn chế và hướng phát triển

- **Tô sáng là ước lượng** theo số ký tự, không phải đồng bộ thật. Đo trên Chuyến Tàu Đêm chương 1 (15 đoạn, so với mốc SSML do Google trả về): sai lệch đầu đoạn lớn nhất 1,3 giây, ở 4 điểm kiểm tra đoạn tô sáng đúng đoạn đang đọc. Đồng bộ chính xác: gửi SSML có `<mark>` đầu mỗi đoạn và bật `enableTimePointing` (API v1beta1) để lưu mốc thời gian thật.
- **Phần trăm là ước lượng** giữa các mốc thật (mỗi yêu cầu TTS xong, file đã lưu). Google lúc nhanh lúc chậm với cùng độ dài, nên thanh có thể chậm lại gần một mốc rồi nhảy lên khi yêu cầu xong.
- **Chương rất dài**: trên 50.000 ký tự thì dùng giọng thiết bị; hướng mở rộng là Long Audio Synthesis (ghi thẳng vào GCS, chạy nền).
- **Phân phối**: URL ký tải thẳng từ GCS; khi đông người nghe có thể đặt Cloud CDN (signed URL/cookie) phía trước.
- **Hàng đợi trong tiến trình**: chỉ đúng với một instance; nhiều instance cần khóa/hàng đợi chung.
- **Giới hạn ngày đếm thiếu** khi tạo lại trong ngày hoặc xóa track (xem S6).
- Web Speech API khác nhau giữa trình duyệt: Chrome tải danh sách giọng chậm (đợi `voiceschanged`), một số giọng online có thể dừng với đoạn rất dài.
