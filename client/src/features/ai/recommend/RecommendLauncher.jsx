import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useLocation, useNavigate } from 'react-router'
import { useAuth } from '../../../shared/auth/useAuth.js'
import { RecommendPanel } from './RecommendPanel.jsx'

export function RecommendLauncher() {
  const { user, isAdmin } = useAuth()
  return isAdmin ? null : <Launcher key={user?.id ?? 'guest'} guest={!user} />
}

function Launcher({ guest }) {
  const { t } = useTranslation('ai')
  const location = useLocation()
  const navigate = useNavigate()
  const [open, setOpen] = useState(null)
  return (
    <>
      <button
        type="button"
        title={t('recommend.title')}
        aria-label={t('recommend.title')}
        aria-haspopup={guest ? undefined : 'dialog'}
        aria-expanded={guest ? undefined : Boolean(open)}
        className="inline-flex min-h-10 max-w-full items-center gap-1.5 rounded-lg px-2 text-sm font-medium text-indigo-700 hover:bg-indigo-50 focus-visible:outline-2"
        onClick={() => (guest ? navigate('/login', { state: { from: location } }) : setOpen(!open))}
      >
        <svg
          aria-hidden="true"
          viewBox="0 0 24 24"
          className="size-5 shrink-0"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.6"
          strokeLinejoin="round"
        >
          <path d="M12 9C9 7 6 6.5 2.5 7v12c3.5-.5 6.5 0 9.5 2 3-2 6-2.5 9.5-2V10M12 9v12M12 9l2-1" />
          <path d="m18 2 1.1 3.1L22 6.2l-2.9 1.1L18 10.5l-1.1-3.2L14 6.2l2.9-1.1Z" />
        </svg>
        <span>{t('recommend.title')}</span>
      </button>
      {open !== null && <RecommendPanel open={open} onClose={() => setOpen(false)} />}
    </>
  )
}
