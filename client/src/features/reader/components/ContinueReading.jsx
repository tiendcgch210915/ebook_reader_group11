import { lazy, Suspense } from 'react'
import { useAuth } from '../../../shared/auth/useAuth.js'
import { ReaderSkeleton } from './ReaderSkeleton.jsx'

const ProgressCards = lazy(() => import('./ProgressCards.jsx'))

export function ContinueReading() {
  const { user } = useAuth()
  if (user?.role !== 'USER') return null
  return (
    <Suspense fallback={<ReaderSkeleton />}>
      <ProgressCards key={user.id} userId={user.id} />
    </Suspense>
  )
}
