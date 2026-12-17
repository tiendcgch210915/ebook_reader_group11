import { useTranslation } from 'react-i18next'

function PanelButton({ buttonRef, controls, open, label, onClick, children }) {
  return (
    <button
      ref={buttonRef}
      type="button"
      className="reader-panel-toggle"
      aria-label={label}
      aria-controls={controls}
      aria-expanded={open}
      title={label}
      onClick={onClick}
    >
      <svg
        aria-hidden="true"
        viewBox="0 0 24 24"
        width="22"
        height="22"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.75"
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        {children}
      </svg>
    </button>
  )
}

export function ReaderPanelActions({ panel, onToggle, notesId, notesButton, aiId, aiButton }) {
  const { t } = useTranslation(['library', 'ai'])
  return (
    <div className="reader-panel-actions">
      <PanelButton
        buttonRef={notesButton}
        controls={notesId}
        open={panel === 'notes'}
        label={t('library:notes.panel')}
        onClick={() => onToggle('notes')}
      >
        <path d="M7 4h12a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2Z" />
        <path d="M3 8h4M3 12h4M3 16h4m3-7h7m-7 4h7m-7 4h4" />
      </PanelButton>
      <PanelButton
        buttonRef={aiButton}
        controls={aiId}
        open={panel === 'ai'}
        label={t('ai:drawer.title')}
        onClick={() => onToggle('ai')}
      >
        <path d="M10 3l1.9 5.1L17 10l-5.1 1.9L10 17l-1.9-5.1L3 10l5.1-1.9L10 3Z" />
        <path d="M18 14v6m-3-3h6m-2-13v4m-2-2h4" />
      </PanelButton>
    </div>
  )
}
