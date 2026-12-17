import { useQuery } from '@tanstack/react-query'
import { useCallback, useEffect, useId, useMemo, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Link, useLocation, useNavigate, useParams } from 'react-router'
import { useAuth } from '../../../shared/auth/useAuth.js'
import { EmptyState, ErrorBox, useToast } from '../../../shared/ui/index.js'
import { AiPanel } from '../../ai/components/AiPanel.jsx'
import { flash } from '../../ai/lib/jump.js'
import { peekReopen } from '../../ai/lib/store.js'
import { AudioPlayer } from '../../audio/components/AudioPlayer.jsx'
import { NoteEditor } from '../../library/components/NoteEditor.jsx'
import { chapterQuery, progressQuery } from '../api.js'
import { useReadingPosition } from '../hooks/useReadingPosition.js'
import { readerIsDocked, scrollToReadingArea } from '../lib/layout.js'
import { chapterSource, resolvePassage } from '../lib/passages.js'
import '../reader.css'
import { BookNotesPanel } from './BookNotesPanel.jsx'
import { ReaderPanelActions } from './ReaderPanelActions.jsx'
import { ReaderSkeleton } from './ReaderSkeleton.jsx'
import { ReaderToolbar } from './ReaderToolbar.jsx'
import { SelectionToolbar } from './SelectionToolbar.jsx'

function OpenChapter({ data, progress, userId, preferences }) {
  const { t, i18n } = useTranslation('reader')
  const { show } = useToast()
  const { book, chapter, chapters, prev, next } = data
  const navigate = useNavigate()
  const location = useLocation()
  const article = useRef(null)
  const toolbar = useRef(null)
  const tail = useRef(null)
  const notesToggle = useRef(null)
  const aiToggle = useRef(null)
  const chapterHeading = useId()
  const notesId = useId()
  const aiId = useId()
  const [reopen] = useState(() => peekReopen(book.id, chapter.chapterNo))
  const [panel, setPanel] = useState(reopen ? 'ai' : null)
  const [aiTab, setAiTab] = useState(reopen?.tab ?? 'explain')
  const [explanation, setExplanation] = useState(null)
  const [noteDraft, setNoteDraft] = useState(null)
  const { fontSize, theme, setFontSize } = preferences
  const source = useMemo(() => chapterSource(chapter.content), [chapter.content])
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

  const chapterPath = (target) => '/read/' + book.id + '/' + target.chapterNo
  const navigateChapter = (target) => {
    if (target) navigate(chapterPath(target))
  }

  function closePanel(button) {
    setPanel(null)
    button.current?.focus({ preventScroll: true })
  }

  function jumpInChapter(jump) {
    if (panel && !readerIsDocked()) setPanel(null)
    jump()
  }

  const scrollToPassage = useCallback(
    (saved) => {
      const target = resolvePassage(source, saved)
      const paragraph = target && article.current?.children[target.paragraph]
      if (!paragraph) {
        show(t('library:notes.passageUnavailable'), 'error')
        return
      }

      const range = document.createRange()
      range.setStart(paragraph.firstChild, target.offset)
      range.setEnd(paragraph.firstChild, target.offset + 1)
      scrollToReadingArea(range.getBoundingClientRect().top)
      paragraph.tabIndex = -1
      paragraph.focus({ preventScroll: true })
      flash(paragraph)
    },
    [show, source, t],
  )

  useEffect(() => {
    const saved = location.state?.notePassage
    if (!saved) return
    const frame = requestAnimationFrame(() => {
      scrollToPassage(saved)
      // Consume the jump so refreshing later resumes from the reader's saved position.
      navigate(location.pathname, { replace: true, state: null })
    })
    return () => cancelAnimationFrame(frame)
  }, [location, navigate, scrollToPassage])

  function jumpToNote(note) {
    if (note.chapter.chapterNo === chapter.chapterNo) {
      jumpInChapter(() => scrollToPassage(note))
    } else {
      navigate(chapterPath(note.chapter), {
        state: { notePassage: { quote: note.quote, sourceOffset: note.sourceOffset } },
      })
    }
  }

  function canJump(note) {
    if (!note.chapter || !note.quote || note.sourceOffset == null) return false
    return note.chapter.chapterNo !== chapter.chapterNo || Boolean(resolvePassage(source, note))
  }

  const navClass =
    'rounded-md px-3 py-2 font-medium underline underline-offset-4 hover:bg-indigo-400/10'
  const notesHeading = notesId + '-heading'
  const aiHeading = aiId + '-heading'
  return (
    <section
      data-reader
      className={
        'reader [overflow-anchor:none] ' +
        (theme === 'dark' ? 'scheme-dark text-slate-100' : 'scheme-light text-slate-900')
      }
    >
      <div
        ref={toolbar}
        data-reader-controls
        className={
          'sticky z-[5] -mx-4 grid gap-2 border-b px-4 py-2 sm:mx-0 sm:rounded-b-lg ' +
          (theme === 'dark'
            ? 'border-slate-700 bg-slate-950 text-slate-100'
            : 'border-slate-200 bg-slate-50 text-slate-900')
        }
      >
        <ReaderToolbar
          {...{ book, chapter, chapters, prev, next, navigateChapter, preferences }}
          changeSize={(size) => {
            capture()
            setFontSize(size)
          }}
        />
        <div>
          <div className="mx-auto w-full max-w-4xl">
            <AudioPlayer chapterId={chapter.id} onEnded={() => navigateChapter(next)} />
          </div>
          <div className="reader-side-tools sm:-mx-4">
            <ReaderPanelActions
              panel={panel}
              onToggle={(name) => setPanel((open) => (open === name ? null : name))}
              notesId={notesId}
              notesButton={notesToggle}
              aiId={aiId}
              aiButton={aiToggle}
            />
            <div className="reader-dock" hidden={!panel}>
              <section
                id={notesId}
                aria-labelledby={notesHeading}
                hidden={panel !== 'notes'}
                className="reader-panel"
                onKeyDown={(event) => {
                  if (event.key === 'Escape' && !event.defaultPrevented) closePanel(notesToggle)
                }}
              >
                <BookNotesPanel
                  bookId={book.id}
                  open={panel === 'notes'}
                  headingId={notesHeading}
                  canJump={canJump}
                  onJump={jumpToNote}
                  onClose={() => closePanel(notesToggle)}
                />
              </section>
              <section
                id={aiId}
                aria-labelledby={aiHeading}
                hidden={panel !== 'ai'}
                className="reader-panel"
              >
                <AiPanel
                  chapterId={chapter.id}
                  open={panel === 'ai'}
                  tab={aiTab}
                  onTab={setAiTab}
                  onClose={() => closePanel(aiToggle)}
                  onJump={jumpInChapter}
                  explanation={explanation}
                  headingId={aiHeading}
                />
              </section>
            </div>
          </div>
        </div>
      </div>
      <div className="reader-content">
        <div className="mx-auto max-w-[65ch] py-6 font-sans sm:py-10" style={{ fontSize }}>
          <h1
            id={chapterHeading}
            className="mb-6 text-2xl leading-snug font-semibold break-words sm:text-3xl"
          >
            {t('chapterLabel', {
              n: new Intl.NumberFormat(i18n.language).format(chapter.chapterNo),
              title: chapter.title,
            })}
          </h1>
          <article
            ref={article}
            data-reader-text
            tabIndex={0}
            aria-labelledby={chapterHeading}
            lang={book.language}
            className="space-y-[1em] leading-[1.75] break-words"
          >
            {source.paragraphs.map((paragraph, index) => (
              <p key={index} data-p={index} className="whitespace-pre-line">
                {paragraph}
              </p>
            ))}
            {!source.paragraphs.length && <EmptyState title={t('emptyChapter')} />}
          </article>
          <SelectionToolbar
            article={article}
            controls={toolbar}
            source={source}
            context={{ bookId: book.id, chapterId: chapter.id, chapterNo: chapter.chapterNo }}
            onExplain={(passage) => {
              setExplanation(passage)
              setAiTab('explain')
              setPanel('ai')
            }}
            onNote={setNoteDraft}
          />
          <nav
            aria-label={t('chapterNavigation')}
            className="mt-8 flex flex-wrap items-center justify-between gap-2 border-t border-current/20 pt-4 text-sm"
          >
            {prev && (
              <Link className={navClass} to={chapterPath(prev)}>
                {t('previous')}
              </Link>
            )}
            {next ? (
              <Link className={'ml-auto ' + navClass} to={chapterPath(next)}>
                {t('next')}
              </Link>
            ) : (
              <div className="ml-auto flex flex-wrap items-center gap-2">
                <span>{t('endOfBook')}</span>
                <Link className={navClass} to={'/books/' + book.id}>
                  {t('backToBook')}
                </Link>
              </div>
            )}
          </nav>
        </div>
      </div>
      <div ref={tail} aria-hidden="true" />
      {noteDraft && (
        <NoteEditor
          passage={noteDraft}
          onClose={() => {
            setNoteDraft(null)
            article.current?.focus({ preventScroll: true })
          }}
        />
      )}
    </section>
  )
}

export default function ChapterReader({ preferences }) {
  const { bookId, chapterNo } = useParams()
  const { user } = useAuth()
  const { t } = useTranslation('reader')
  const chapter = useQuery(chapterQuery(user.id, bookId, chapterNo))
  const progress = useQuery(progressQuery(user.id, bookId))
  if (chapter.isLoadingError && chapter.error?.status === 404)
    return (
      <EmptyState
        title={t('chapterNotFound')}
        action={
          <Link className="text-indigo-700 underline" to={'/books/' + bookId}>
            {t('backToBook')}
          </Link>
        }
      />
    )
  const failed = [chapter, progress].find((query) => query.isLoadingError)
  if (failed) return <ErrorBox error={failed.error} onRetry={failed.refetch} />
  if (chapter.isPending || progress.isPending) return <ReaderSkeleton />
  return (
    <OpenChapter
      key={user.id + '-' + bookId + '-' + chapterNo}
      data={chapter.data}
      progress={progress.data}
      userId={user.id}
      preferences={preferences}
    />
  )
}
