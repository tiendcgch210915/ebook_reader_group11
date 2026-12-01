import { lazy, Suspense } from 'react'
import { ReaderSkeleton } from '../components/ReaderSkeleton.jsx'
import { useReaderPreferences } from '../hooks/useReaderPreferences.js'

const ChapterReader = lazy(() => import('../components/ChapterReader.jsx'))

export function ReaderPage() {
  const preferences = useReaderPreferences()
  return (
    <Suspense fallback={<ReaderSkeleton />}>
      <ChapterReader preferences={preferences} />
    </Suspense>
  )
}
