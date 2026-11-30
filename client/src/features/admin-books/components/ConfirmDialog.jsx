import { useEffect, useId, useRef } from 'react'
import { useTranslation } from 'react-i18next'
import { Button, ErrorBox } from '../../../shared/ui/index.js'
import { useAdminWrite } from '../api.js'

export function ConfirmDialog({ trigger, title, description, path, notice, onClose, onDeleted }) {
  const { t } = useTranslation('admin-books')
  const dialogRef = useRef(null)
  const titleId = useId()
  const descriptionId = useId()
  const remove = useAdminWrite(path, 'DELETE', notice)

  useEffect(() => {
    const dialog = dialogRef.current
    dialog.showModal()
    return () => {
      dialog.close()
      const target = trigger?.isConnected ? trigger : document.querySelector('main h1')
      target?.focus()
    }
  }, [trigger])

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby={titleId}
      aria-describedby={descriptionId}
      className="fixed inset-0 m-auto w-[min(28rem,calc(100%-2rem))] space-y-4 rounded-xl border border-slate-200 bg-white p-6 shadow-xl backdrop:bg-slate-900/45"
      onCancel={(event) => {
        event.preventDefault()
        onClose()
      }}
    >
      <h2 id={titleId} className="text-xl font-semibold break-words">
        {title}
      </h2>
      <p id={descriptionId} className="text-sm leading-relaxed text-slate-700">
        {description}
      </p>
      {remove.isError && <ErrorBox error={remove.error} />}
      <div className="flex justify-end gap-2">
        <Button autoFocus variant="secondary" onClick={onClose}>
          {t('actions.cancel')}
        </Button>
        <Button
          variant="danger"
          loading={remove.isPending}
          onClick={() => remove.mutate(undefined, { onSuccess: onDeleted })}
        >
          {t('actions.delete')}
        </Button>
      </div>
    </dialog>
  )
}
