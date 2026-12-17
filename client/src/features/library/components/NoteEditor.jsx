import { useId, useLayoutEffect, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useCreateNote } from '../hooks.js'
import { NoteForm } from './NoteForm.jsx'

export function NoteEditor({ passage, onClose }) {
  const { t } = useTranslation('library')
  const create = useCreateNote()
  const [requestId] = useState(() => crypto.randomUUID?.())
  const { chapterId, quote, sourceOffset } = passage
  const dialog = useRef(null)
  const titleId = useId()

  useLayoutEffect(() => {
    if (!dialog.current.open) dialog.current.showModal()
  }, [])

  return (
    <dialog
      ref={dialog}
      aria-labelledby={titleId}
      className="m-auto max-h-[85dvh] w-[min(30rem,calc(100%-2rem))] overflow-auto rounded-xl border border-slate-200 bg-white p-5 text-slate-900 shadow-xl scheme-light backdrop:bg-black/40"
      onCancel={(event) => {
        if (create.isPending) event.preventDefault()
      }}
      onClose={onClose}
    >
      <h2 id={titleId} className="mb-4 text-lg font-semibold">
        {t('notes.add')}
      </h2>
      <NoteForm
        chapterId={chapterId}
        quote={quote}
        pending={create.isPending}
        error={create.error}
        onCancel={() => dialog.current.close()}
        onSave={async (data) => {
          await create.mutateAsync({ ...data, sourceOffset, requestId })
          dialog.current?.close()
        }}
      />
    </dialog>
  )
}
