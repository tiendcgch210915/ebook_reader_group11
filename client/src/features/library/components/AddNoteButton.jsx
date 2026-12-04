import { useId, useLayoutEffect, useRef, useState } from 'react'
import { flushSync } from 'react-dom'
import { useTranslation } from 'react-i18next'
import { Link } from 'react-router'
import { useAuth } from '../../../shared/auth/useAuth.js'
import { Button, ErrorBox } from '../../../shared/ui/index.js'
import { useCreateNote, useNotes } from '../hooks.js'
import { NoteForm } from './NoteForm.jsx'

function ChapterNoteBar({ chapterId, selectedText }) {
  const { t, i18n } = useTranslation('library')
  const notes = useNotes(chapterId)
  const create = useCreateNote()
  const [quote, setQuote] = useState('')
  const pointerQuote = useRef('')
  const dialog = useRef(null)
  const button = useRef(null)
  const bar = useRef(null)
  const titleId = useId()

  useLayoutEffect(() => {
    const player = document.querySelector('.audio-bar')
    if (!player) return
    const element = bar.current
    // The fixed player's margin and controls both affect the space below this bar.
    const align = () => {
      element.style.bottom = `${Math.max(0, window.innerHeight - player.getBoundingClientRect().top)}px`
    }
    align()
    const observer = new ResizeObserver(align)
    observer.observe(player)
    window.addEventListener('resize', align)
    return () => {
      observer.disconnect()
      window.removeEventListener('resize', align)
    }
  }, [])

  function open() {
    const selection = pointerQuote.current || selectedText
    pointerQuote.current = ''
    if (!selection || create.isPending) return
    create.reset()
    flushSync(() => setQuote(selection))
    dialog.current.showModal()
  }

  return (
    <>
      <div
        ref={bar}
        className="sticky bottom-0 z-10 mx-auto max-w-2xl space-y-1 rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 shadow-sm scheme-light"
      >
        <p className="truncate text-slate-700">{selectedText || t('notes.selectHint')}</p>
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
          <Button
            ref={button}
            aria-disabled={!selectedText || create.isPending}
            className="px-3 py-1.5 aria-disabled:opacity-60"
            onPointerDownCapture={() => {
              pointerQuote.current = selectedText
            }}
            onPointerCancel={() => {
              pointerQuote.current = ''
            }}
            onKeyDown={() => {
              pointerQuote.current = ''
            }}
            onMouseDown={(event) => event.preventDefault()}
            onClick={open}
          >
            {t('notes.add')}
          </Button>
          {notes.isSuccess && (
            <Link
              to={`/notes?chapterId=${chapterId}`}
              className="font-medium text-indigo-700 underline underline-offset-4"
            >
              {t('notes.inChapter', {
                n: new Intl.NumberFormat(i18n.language).format(notes.data.items.length),
              })}
            </Link>
          )}
          {notes.isError && <ErrorBox error={notes.error} onRetry={notes.refetch} />}
        </div>
      </div>
      <dialog
        ref={dialog}
        aria-labelledby={titleId}
        className="m-auto max-h-[85dvh] w-[min(30rem,calc(100%-2rem))] overflow-auto rounded-xl border border-slate-200 bg-white p-5 text-slate-900 shadow-xl scheme-light backdrop:bg-black/40"
        onClose={() => {
          setQuote('')
          button.current?.focus({ preventScroll: true })
        }}
      >
        <h2 id={titleId} className="mb-4 text-lg font-semibold">
          {t('notes.add')}
        </h2>
        {quote && (
          <NoteForm
            chapterId={chapterId}
            quote={quote}
            pending={create.isPending}
            error={create.error}
            onCancel={() => dialog.current.close()}
            onSave={(data) => create.mutate(data, { onSuccess: () => dialog.current?.close() })}
          />
        )}
      </dialog>
    </>
  )
}

export function AddNoteButton({ chapterId, selectedText }) {
  const { user } = useAuth()
  if (user?.role !== 'USER') return null
  return <ChapterNoteBar chapterId={chapterId} selectedText={selectedText} />
}
