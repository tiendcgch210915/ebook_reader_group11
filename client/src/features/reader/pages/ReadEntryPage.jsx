import { useQuery } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import { Link, Navigate, useParams } from 'react-router'
import { useAuth } from '../../../shared/auth/useAuth.js'
import { EmptyState, ErrorBox } from '../../../shared/ui/index.js'
import { bookQuery } from '../../catalog/api.js'
import { progressQuery } from '../api.js'
import { ReaderSkeleton } from '../components/ReaderSkeleton.jsx'

export default function ReadEntryPage() {
  const { bookId } = useParams()
  const { user } = useAuth()
  const { t } = useTranslation('reader')
  const progress = useQuery(progressQuery(user.id, bookId))
  const book = useQuery({
    ...bookQuery(bookId),
    enabled: progress.isSuccess && progress.data === null && !progress.isFetching,
  })
  if (progress.isPending || progress.isFetching) return <ReaderSkeleton />
  if (progress.isError) return <ErrorBox error={progress.error} onRetry={progress.refetch} />
  if (progress.data) return <Navigate replace to={`/read/${bookId}/${progress.data.chapterNo}`} />
  if (book.isPending || book.isFetching) return <ReaderSkeleton />
  if (book.error?.status === 404)
    return (
      <EmptyState
        title={t('bookNotFound')}
        action={
          <Link to="/" className="text-indigo-700 underline">
            {t('common:ui.home')}
          </Link>
        }
      />
    )
  if (book.isError) return <ErrorBox error={book.error} onRetry={book.refetch} />
  if (!book.data.chapters.length)
    return (
      <EmptyState
        title={t('noChapters')}
        action={
          <Link to={`/books/${bookId}`} className="text-indigo-700 underline">
            {t('backToBook')}
          </Link>
        }
      />
    )
  return <Navigate replace to={`/read/${bookId}/${book.data.chapters[0].chapterNo}`} />
}
