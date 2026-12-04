import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Button } from '../../../shared/ui/index.js'

export function ConfirmButton({ label, disabled, onConfirm, children }) {
  const { t } = useTranslation('library')
  const [asking, setAsking] = useState(false)
  if (!asking) {
    const ask = () => setAsking(true)
    return children ? (
      children(ask)
    ) : (
      <Button variant="secondary" disabled={disabled} onClick={ask}>
        {label}
      </Button>
    )
  }
  return (
    <div
      role="group"
      aria-label={t('confirm.question')}
      className="flex flex-wrap items-center gap-2 text-sm"
    >
      <span>{t('confirm.question')}</span>
      <Button
        variant="danger"
        disabled={disabled}
        onClick={() => {
          onConfirm()
          setAsking(false)
        }}
      >
        {t('confirm.ok')}
      </Button>
      <Button variant="secondary" disabled={disabled} onClick={() => setAsking(false)}>
        {t('actions.cancel')}
      </Button>
    </div>
  )
}
