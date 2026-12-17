import { useTranslation } from 'react-i18next'
import { ErrorBox, Spinner } from '../../../shared/ui/index.js'
import { NoteCard } from '../../library/components/NoteCard.jsx'
import { useBookNotes } from '../../library/hooks.js'

export function BookNotesPanel({ bookId, open, headingId, onClose, canJump, onJump }) {
  const { t, i18n } = useTranslation('library')
  const notes = useBookNotes(bookId, open)
  const groups = new Map()
  for (const note of notes.data?.items ?? []) {
    const chapterNo = note.chapter?.chapterNo
    if (!groups.has(chapterNo)) groups.set(chapterNo, [])
    groups.get(chapterNo).push(note)
  }
  const sorted = [...groups].sort(([a], [b]) => (a ?? Infinity) - (b ?? Infinity))
  const number = new Intl.NumberFormat(i18n.language)

  return (
    <>
      <div className="reader-panel-heading">
        <h2 id={headingId} className="font-semibold">
          {t('notes.book')}
        </h2>
        <button type="button" className="reader-panel-close" onClick={onClose}>
          {t('notes.hide')}
        </button>
      </div>
      <div className="reader-panel-scroll space-y-4 p-3">
        {notes.isPending ? (
          <Spinner size="sm" label={t('notes.loadingBook')} />
        ) : notes.isError ? (
          <ErrorBox error={notes.error} onRetry={notes.refetch} />
        ) : sorted.length ? (
          sorted.map(([chapterNo, items]) => (
            <section key={chapterNo ?? 'unknown'} className="space-y-2">
              <h3 className="text-sm font-semibold wrap-anywhere">
                {chapterNo == null
                  ? t('notes.chapterUnknown')
                  : t('reader:chapterLabel', {
                      n: number.format(chapterNo),
                      title: items[0].chapter.title,
                    })}
              </h3>
              <ul className="space-y-2">
                {items.map((note) => (
                  <li key={note.id}>
                    <NoteCard
                      note={note}
                      showContext={false}
                      onJump={canJump(note) ? onJump : undefined}
                    />
                  </li>
                ))}
              </ul>
            </section>
          ))
        ) : (
          <div className="space-y-1 text-sm">
            <p className="font-medium">{t('notes.emptyBook')}</p>
            <p className="note-muted">{t('notes.selectHint')}</p>
          </div>
        )}
      </div>
    </>
  )
}
