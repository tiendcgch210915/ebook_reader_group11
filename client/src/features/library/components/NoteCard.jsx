import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Link } from 'react-router'
import { Button } from '../../../shared/ui/index.js'
import { useDeleteNote, useEditNote } from '../hooks.js'
import { ConfirmButton } from './ConfirmButton.jsx'
import { NoteForm } from './NoteForm.jsx'

export function NoteCard({ note, showContext = true, onJump }) {
  const { t, i18n } = useTranslation('library')
  const [editing, setEditing] = useState(false)
  const edit = useEditNote()
  const remove = useDeleteNote()
  const busy = edit.isPending || remove.isPending
  const { id, book, chapter, quote, content, sourceOffset, createdAt, updatedAt } = note
  const chapterPath = chapter && `/read/${book.id}/${chapter.chapterNo}`
  const date = new Intl.DateTimeFormat(i18n.language, { dateStyle: 'medium', timeStyle: 'short' })
  return (
    <article
      className={
        'note-card min-w-0 space-y-3 rounded-xl border border-slate-200 bg-white ' +
        (showContext ? 'p-4 sm:p-5' : 'p-3')
      }
    >
      {showContext && (
        <header className="space-y-1">
          <h2 className="font-semibold wrap-anywhere text-slate-950">
            <Link to={`/books/${book.id}`} className="hover:underline">
              {book.title}
            </Link>
          </h2>
          {chapter && (
            <Link
              to={chapterPath}
              className="text-sm font-medium wrap-anywhere text-indigo-700 underline underline-offset-4"
            >
              {t('reader:chapterLabel', {
                n: new Intl.NumberFormat(i18n.language).format(chapter.chapterNo),
                title: chapter.title,
              })}
            </Link>
          )}
        </header>
      )}
      <p className="note-muted flex flex-wrap gap-2 text-xs text-slate-600">
        <time dateTime={createdAt}>{date.format(new Date(createdAt))}</time>
        {Date.parse(updatedAt) > Date.parse(createdAt) && <span>{t('notes.edited')}</span>}
      </p>
      {editing ? (
        <div className="note-edit">
          <NoteForm
            quote={quote}
            content={content}
            pending={busy}
            error={edit.error}
            onCancel={() => setEditing(false)}
            onSave={async ({ content }) => {
              await edit.mutateAsync({ id, content })
              setEditing(false)
            }}
          />
        </div>
      ) : (
        <>
          {quote && (
            <blockquote
              className={
                'note-muted border-l-4 border-indigo-200 pl-3 text-sm wrap-anywhere whitespace-pre-line text-slate-600 ' +
                (showContext ? 'max-h-40 overflow-auto' : 'line-clamp-2')
              }
            >
              {quote}
            </blockquote>
          )}
          <p className="wrap-anywhere whitespace-pre-line">{content}</p>
          <div className="flex flex-wrap gap-2">
            {onJump && (
              <button
                type="button"
                className="reader-passage-link min-h-10 rounded-md px-1 text-sm font-medium underline underline-offset-4"
                onClick={() => onJump(note)}
              >
                {t('notes.jump')}
              </button>
            )}
            {showContext && chapterPath && quote && sourceOffset != null && (
              <Link
                to={chapterPath}
                state={{ notePassage: { quote, sourceOffset } }}
                className="inline-flex min-h-10 items-center rounded-md px-1 text-sm font-medium text-indigo-700 underline underline-offset-4 hover:bg-indigo-50 focus-visible:outline-2 focus-visible:outline-indigo-600"
              >
                {t('notes.jump')}
              </Link>
            )}
            <Button
              variant="secondary"
              disabled={busy}
              onClick={() => {
                edit.reset()
                setEditing(true)
              }}
            >
              {t('actions.edit')}
            </Button>
            <ConfirmButton
              label={t('actions.delete')}
              disabled={busy}
              onConfirm={() => remove.mutate(id)}
            />
          </div>
        </>
      )}
    </article>
  )
}
