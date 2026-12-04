import { useTranslation } from 'react-i18next'
import { Link, useSearchParams } from 'react-router'
import { Button, EmptyState, ErrorBox } from '../../../shared/ui/index.js'
import { LibrarySkeleton } from '../components/LibrarySkeleton.jsx'
import { NoteCard } from '../components/NoteCard.jsx'
import { useNotes } from '../hooks.js'

function getChapterFilter(params) {
  const values = params.getAll('chapterId')
  if (values.length !== 1 || !/^\d+$/.test(values[0])) return undefined
  const id = Number(values[0])
  return id >= 1 && id <= 2_147_483_647 ? id : undefined
}

export function NotesPage() {
  const { t } = useTranslation('library')
  const [params, setParams] = useSearchParams()
  const chapterId = getChapterFilter(params)
  const notes = useNotes(chapterId)
  function showAll() {
    const next = new URLSearchParams(params)
    next.delete('chapterId')
    setParams(next)
  }
  return (
    <section className="mx-auto max-w-3xl space-y-5">
      <h1 className="text-2xl font-bold text-slate-950">{t('notes.title')}</h1>
      {chapterId && (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-indigo-200 bg-indigo-50 px-3 py-2 text-sm text-indigo-900">
          <span>{t('notes.filtered')}</span>
          <Button variant="secondary" onClick={showAll}>
            {t('notes.showAll')}
          </Button>
        </div>
      )}
      {notes.isPending ? (
        <LibrarySkeleton />
      ) : notes.isError ? (
        <ErrorBox error={notes.error} onRetry={notes.refetch} />
      ) : notes.data.items.length ? (
        <ul className="space-y-3">
          {notes.data.items.map((note) => (
            <li key={note.id}>
              <NoteCard note={note} />
            </li>
          ))}
        </ul>
      ) : chapterId ? (
        <p className="text-sm text-slate-600">{t('notes.emptyFilter')}</p>
      ) : (
        <EmptyState
          title={t('notes.empty')}
          description={t('notes.emptyHint')}
          action={
            <Link to="/" className="text-sm font-medium text-indigo-700 underline">
              {t('actions.browse')}
            </Link>
          }
        />
      )}
    </section>
  )
}
