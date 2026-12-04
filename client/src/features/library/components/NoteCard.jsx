import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Link } from 'react-router'
import { Button } from '../../../shared/ui/index.js'
import { useDeleteNote, useEditNote } from '../hooks.js'
import { ConfirmButton } from './ConfirmButton.jsx'
import { NoteForm } from './NoteForm.jsx'

export function NoteCard({ note }) {
  const { t, i18n } = useTranslation('library')
  const [editing, setEditing] = useState(false)
  const edit = useEditNote()
  const remove = useDeleteNote()
  const busy = edit.isPending || remove.isPending
  const { id, book, chapter, quote, content, createdAt, updatedAt } = note
  const date = new Intl.DateTimeFormat(i18n.language, { dateStyle: 'medium', timeStyle: 'short' })
  return (
    <article className="min-w-0 space-y-3 rounded-xl border border-slate-200 bg-white p-4 sm:p-5">
      <header className="space-y-1">
        <h2 className="font-semibold wrap-anywhere text-slate-950">
          <Link to={`/books/${book.id}`} className="hover:underline">
            {book.title}
          </Link>
        </h2>
        <Link
          to={`/read/${book.id}/${chapter.chapterNo}`}
          className="text-sm font-medium wrap-anywhere text-indigo-700 underline underline-offset-4"
        >
          {t('reader:chapterLabel', {
            n: new Intl.NumberFormat(i18n.language).format(chapter.chapterNo),
            title: chapter.title,
          })}
        </Link>
      </header>
      <p className="flex flex-wrap gap-2 text-xs text-slate-600">
        <time dateTime={createdAt}>{date.format(new Date(createdAt))}</time>
        {Date.parse(updatedAt) > Date.parse(createdAt) && <span>{t('notes.edited')}</span>}
      </p>
      {editing ? (
        <NoteForm
          quote={quote}
          content={content}
          pending={busy}
          error={edit.error}
          onCancel={() => setEditing(false)}
          onSave={({ content }) =>
            edit.mutate({ id, content }, { onSuccess: () => setEditing(false) })
          }
        />
      ) : (
        <>
          <blockquote className="max-h-40 overflow-auto border-l-4 border-indigo-200 pl-3 text-sm wrap-anywhere whitespace-pre-line text-slate-600">
            {quote}
          </blockquote>
          <p className="wrap-anywhere whitespace-pre-line text-slate-900">{content}</p>
          <div className="flex flex-wrap gap-2">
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
