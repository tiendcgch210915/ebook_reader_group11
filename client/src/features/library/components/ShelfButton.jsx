import { useTranslation } from 'react-i18next'
import { Link, useLocation } from 'react-router'
import { useAuth } from '../../../shared/auth/useAuth.js'
import { ErrorBox } from '../../../shared/ui/index.js'
import { useRemoveFromShelf, useSetShelfStatus, useShelf } from '../hooks.js'
import { ConfirmButton } from './ConfirmButton.jsx'
import { ShelfStatusSelect } from './ShelfStatusSelect.jsx'

function UserShelfButton({ bookId }) {
  const { t } = useTranslation('library')
  const shelf = useShelf()
  const save = useSetShelfStatus()
  const remove = useRemoveFromShelf()
  if (shelf.isPending)
    return <ShelfStatusSelect value="" disabled emptyLabel={t('common:ui.loading')} />
  if (shelf.isError) return <ErrorBox error={shelf.error} onRetry={shelf.refetch} />

  const status = shelf.data.items.find((item) => item.bookId === bookId)?.status ?? ''
  const busy = save.isPending || remove.isPending
  return (
    <ConfirmButton disabled={busy} onConfirm={() => remove.mutate(bookId)}>
      {(askToRemove) => (
        <ShelfStatusSelect
          value={status}
          emptyLabel={t('shelf.off')}
          disabled={busy}
          onChange={(next) => {
            if (next) save.mutate({ bookId, status: next })
            else if (status) askToRemove()
          }}
        />
      )}
    </ConfirmButton>
  )
}

export function ShelfButton({ bookId }) {
  const { user, isAdmin } = useAuth()
  const location = useLocation()
  const { t } = useTranslation('library')
  if (isAdmin) return null
  if (!user)
    return (
      <Link
        className="inline-flex items-center rounded-lg px-3 py-2 text-sm font-medium text-indigo-700 underline underline-offset-4"
        to="/login"
        state={{ from: location }}
      >
        {t('shelf.login')}
      </Link>
    )
  return <UserShelfButton bookId={bookId} />
}
