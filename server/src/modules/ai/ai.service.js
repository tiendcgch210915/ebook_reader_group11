import { aiProviders, aiReady, config } from '../../core/config.js'
import { AppError } from '../../core/errors.js'
import { prisma } from '../../core/prisma.js'
import { createAnthropic } from './anthropic.js'
import { createBudget } from './ai.budget.js'
import {
  askOutput,
  askPrompt,
  explainOutput,
  explainPrompt,
  summaryOutput,
  summaryPrompt,
} from './ai.prompts.js'
import {
  BOOK_CONTEXT_MAX_CHARS,
  bookContext,
  selectionWindow,
  splitParagraphs,
  textHash,
  validateCitations,
} from './ai.text.js'
import { createLlm } from './llm.js'
import { createOpenAi } from './openai.js'

// F7 — AI service. Only book text, the selection and the question go to the providers.

const factories = {
  openai: () =>
    createOpenAi({
      apiKey: config.OPENAI_API_KEY,
      model: config.OPENAI_MODEL,
      effort: config.OPENAI_REASONING_EFFORT,
    }),
  anthropic: () => createAnthropic({ apiKey: config.ANTHROPIC_API_KEY, model: config.ANTHROPIC_MODEL }),
}
const llm = createLlm({
  providers: aiProviders.map(({ name }) => factories[name]()),
  fallbackMaxPerDay: config.AI_FALLBACK_MAX_PER_DAY,
})
const budget = createBudget({ limit: config.AI_MAX_REQUESTS_PER_HOUR })

// One request = one unit of the user's hourly budget, taken right before the first provider call.
const charge = (userId) => () => budget.consume(userId)

const bookSelect = { id: true, title: true, author: true, language: true }
const chapterSelect = {
  id: true,
  chapterNo: true,
  title: true,
  content: true,
  book: { select: bookSelect },
}
const withSummary = {
  ...chapterSelect,
  summary: { select: { summary: true, model: true, createdAt: true } },
}

async function loadChapter(chapterId, select = chapterSelect) {
  const chapter = await prisma.chapter.findUnique({ where: { id: chapterId }, select })
  if (!chapter) throw new AppError(404, 'Chapter not found')
  return chapter
}

export function status(userId) {
  const { used, resetInSec } = budget.peek(userId)
  return {
    enabled: aiReady,
    model: aiProviders[0]?.model ?? null,
    limitPerHour: budget.limit,
    usedThisHour: used,
    resetInSec,
  }
}

export async function explain({ userId, chapterId, text, mode, lang }) {
  const chapter = await loadChapter(chapterId)
  const excerpt = selectionWindow(chapter.content, text)
  const { system, user } = explainPrompt({
    mode,
    lang,
    book: chapter.book,
    chapter,
    excerpt,
    selection: text,
  })
  const result = await llm.generate({
    system,
    user,
    validate: explainOutput,
    meta: { route: '/ai/explain', userId },
    beforeFirstCall: charge(userId),
  })
  return { answer: result.data, model: result.model }
}

// ---- Summaries: one row per chapter, shared by everyone, free once cached -------------------

// The stored summary, or null when there is none or the chapter changed since (textHash).
function freshSummary(chapter) {
  const row = chapter.summary
  if (!row) return null
  let stored
  try {
    stored = JSON.parse(row.summary)
  } catch {
    return null
  }
  if (stored?.textHash !== textHash(chapter)) return null
  const parsed = summaryOutput.safeParse(stored)
  if (!parsed.success) return null
  return { ...parsed.data, model: row.model, createdAt: row.createdAt, cached: true }
}

export async function getSummary(chapterId) {
  return freshSummary(await loadChapter(chapterId, withSummary))
}

// The chapter text sent for a summary, cut at a paragraph boundary like the book context.
function chapterText(content) {
  const kept = []
  let size = 0
  for (const paragraph of splitParagraphs(content)) {
    size += paragraph.length + 2
    if (size > BOOK_CONTEXT_MAX_CHARS) break
    kept.push(paragraph)
  }
  return kept.join('\n\n')
}

async function createSummary(chapter, userId) {
  const prompt = summaryPrompt({ book: chapter.book, chapter, text: chapterText(chapter.content) })
  const result = await llm.generate({
    ...prompt,
    validate: summaryOutput,
    meta: { route: '/ai/summarize', userId },
    beforeFirstCall: charge(userId),
  })
  const { overview, keyPoints } = result.data
  const data = {
    summary: JSON.stringify({ overview, keyPoints, textHash: textHash(chapter) }),
    model: result.model,
    createdAt: new Date(),
  }
  const row = await prisma.chapterSummary.upsert({
    where: { chapterId: chapter.id },
    create: { chapterId: chapter.id, ...data },
    update: data,
    select: { model: true, createdAt: true },
  })
  return { overview, keyPoints, model: row.model, createdAt: row.createdAt, cached: false }
}

// chapterId → the summary being generated, so two users never pay for two calls.
const running = new Map()

export async function summarize({ user, chapterId, force }) {
  if (force && user.role !== 'ADMIN')
    throw new AppError(403, 'Only admins can regenerate a summary')
  const chapter = await loadChapter(chapterId, withSummary)
  if (!force) {
    const cached = freshSummary(chapter)
    if (cached) return cached
  }
  const pending = running.get(chapterId)
  if (pending) return { ...(await pending), cached: true }
  const job = createSummary(chapter, user.id)
  running.set(chapterId, job)
  try {
    return await job
  } finally {
    running.delete(chapterId)
  }
}

// ---- Ask: the whole book (≤ 60,000 characters) in one request -------------------------------

export async function ask({ userId, chapterId, question, lang }) {
  const current = await prisma.chapter.findUnique({
    where: { id: chapterId },
    select: {
      id: true,
      book: {
        select: {
          ...bookSelect,
          chapters: {
            orderBy: { chapterNo: 'asc' },
            select: { id: true, chapterNo: true, title: true, content: true },
          },
        },
      },
    },
  })
  if (!current) throw new AppError(404, 'Chapter not found')
  const { chapters, ...book } = current.book
  const context = bookContext(book, chapters, current.id, question)
  const result = await llm.generate({
    ...askPrompt({ lang, context: context.text, question }),
    validate: askOutput,
    meta: { route: '/ai/ask', userId },
    beforeFirstCall: charge(userId),
  })
  const checked = validateCitations(result.data, context.map)
  return {
    found: checked.found,
    answer: checked.answer,
    citations: checked.citations.map(({ chapter, paragraph, quote }) => {
      const entry = context.map.get(`${chapter}.${paragraph}`)
      return {
        chapterId: entry.chapterId,
        chapterNo: chapter,
        chapterTitle: entry.chapterTitle,
        paragraph,
        quote,
      }
    }),
    bookId: book.id,
    model: result.model,
  }
}
