import { useQuery } from '@tanstack/react-query'
import { useRef } from 'react'
import { useTranslation } from 'react-i18next'
import { Link, useNavigate, useParams } from 'react-router'
import { useAuth } from '../../../shared/auth/useAuth.js'
import { EmptyState, ErrorBox } from '../../../shared/ui/index.js'
import { AiPanel } from '../../ai/components/AiPanel.jsx'
import { AudioPlayer } from '../../audio/components/AudioPlayer.jsx'
import { AddNoteButton } from '../../library/components/AddNoteButton.jsx'
import { chapterQuery, progressQuery } from '../api.js'
import { ReaderSkeleton } from './ReaderSkeleton.jsx'
import { ReaderToolbar } from './ReaderToolbar.jsx'
import { useArticleSelection } from '../hooks/useArticleSelection.js'
import { useReadingPosition } from '../hooks/useReadingPosition.js'

function OpenChapter({ data, progress, userId, preferences }) {
  const { t, i18n } = useTranslation('reader')
  const { book, chapter, chapters, prev, next } = data
  const navigate = useNavigate()
  const article = useRef(null)
  const toolbar = useRef(null)
  const tail = useRef(null)
  const { fontSize, theme, setFontSize } = preferences
  const capture = useReadingPosition({
    article,
    toolbar,
    tail,
    bookId: book.id,
    chapterNo: chapter.chapterNo,
    userId,
    progress,
    fontSize,
  })
  const selectedText = useArticleSelection(article)
  const paragraphs = chapter.content
    .replace(/\r\n?/g, '\n')
    .trim()
    .split(/\n\s*\n/)
    .filter(Boolean)
  const navigateChapter = (target) => {
    if (target) navigate(`/read/${book.id}/${target.chapterNo}`)
  }
  const goNext = () => navigateChapter(next)
  const navClass =
    'rounded-md px-3 py-2 font-medium underline underline-offset-4 hover:bg-indigo-400/10'
  return (
    <section
      className={`[overflow-anchor:none] ${theme === 'dark' ? 'text-slate-100' : 'text-slate-900'}`}
    >
      <ReaderToolbar
        {...{ toolbar, book, chapter, chapters, prev, next, navigateChapter, preferences }}
        changeSize={(size) => {
          capture()
          setFontSize(size)
        }}
      />
      <div className="mx-auto max-w-[65ch] py-6 font-sans sm:py-10" style={{ fontSize }}>
        <h1 className="mb-6 text-2xl leading-snug font-semibold break-words sm:text-3xl">
          {t('chapterLabel', {
            n: new Intl.NumberFormat(i18n.language).format(chapter.chapterNo),
            title: chapter.title,
          })}
        </h1>
        <article
          ref={article}
          lang={book.language}
          className="space-y-[1em] leading-[1.75] break-words"
        >
          {paragraphs.map((paragraph, index) => (
            <p key={index} data-p={index} className="whitespace-pre-line">
              {paragraph}
            </p>
          ))}
          {!paragraphs.length && <EmptyState title={t('emptyChapter')} />}
        </article>
        <nav
          aria-label={t('chapterNavigation')}
          className="mt-8 flex flex-wrap items-center justify-between gap-2 border-t border-current/20 pt-4 text-sm"
        >
          {prev && (
            <Link className={navClass} to={`/read/${book.id}/${prev.chapterNo}`}>
              {t('previous')}
            </Link>
          )}
          {next ? (
            <Link className={`ml-auto ${navClass}`} to={`/read/${book.id}/${next.chapterNo}`}>
              {t('next')}
            </Link>
          ) : (
            <div className="ml-auto flex flex-wrap items-center gap-2">
              <span>{t('endOfBook')}</span>
              <Link className={navClass} to={`/books/${book.id}`}>
                {t('backToBook')}
              </Link>
            </div>
          )}
        </nav>
        <div className="mt-5 space-y-2 text-base">
          <AudioPlayer chapterId={chapter.id} onEnded={goNext} />
          <AiPanel chapterId={chapter.id} selectedText={selectedText} />
        </div>
      </div>
      <div ref={tail} aria-hidden="true" />
      <AddNoteButton chapterId={chapter.id} selectedText={selectedText} />
    </section>
  )
}

export default function ChapterReader({ preferences }) {
  const { bookId, chapterNo } = useParams()
  const { user } = useAuth()
  const { t } = useTranslation('reader')
  const chapter = useQuery(chapterQuery(user.id, bookId, chapterNo))
  const progress = useQuery(progressQuery(user.id, bookId))
  if (chapter.error?.status === 404)
    return (
      <EmptyState
        title={t('chapterNotFound')}
        action={
          <Link className="text-indigo-700 underline" to={`/books/${bookId}`}>
            {t('backToBook')}
          </Link>
        }
      />
    )
  const failed = [chapter, progress].find((query) => query.isError)
  if (failed) return <ErrorBox error={failed.error} onRetry={failed.refetch} />
  if (chapter.isPending || chapter.isFetching || progress.isPending || progress.isFetching)
    return <ReaderSkeleton />
  return (
    <OpenChapter
      key={`${user.id}-${bookId}-${chapterNo}`}
      data={chapter.data}
      progress={progress.data}
      userId={user.id}
      preferences={preferences}
    />
  )
}
