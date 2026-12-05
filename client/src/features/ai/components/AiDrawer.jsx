import { useEffect, useId, useRef } from 'react'
import { useTranslation } from 'react-i18next'

export const DRAWER_WIDTH = 400
const TABS = ['explain', 'summary', 'ask']
const ARROWS = { ArrowRight: 1, ArrowLeft: -1 }

function CloseIcon() {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 24 24"
      width="20"
      height="20"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
    >
      <path d="M6 6l12 12M18 6 6 18" />
    </svg>
  )
}

// A non-modal sheet: on the right (400 px) on desktop, at the bottom (85 vh) on mobile. Esc and the
// close button close it; focus moves in when it opens (to the Explain button after the chip, else
// to the selected tab). Tabs follow the ARIA tabs pattern (arrows, Home, End).
export function AiDrawer({ tab, onTab, onClose, focus, status, style, children }) {
  const { t } = useTranslation('ai')
  const id = useId()
  const root = useRef(null)

  useEffect(() => {
    const onKeyDown = (event) => {
      if (event.key === 'Escape' && !event.isComposing && !event.defaultPrevented) onClose()
    }
    document.addEventListener('keydown', onKeyDown)
    return () => document.removeEventListener('keydown', onKeyDown)
  }, [onClose])

  useEffect(() => {
    const drawer = root.current
    const action =
      focus.target === 'explain' ? drawer.querySelector('[data-ai-focus="explain"]') : null
    const target =
      action && !action.disabled ? action : drawer.querySelector('[role="tab"][aria-selected="true"]')
    target?.focus({ preventScroll: true })
  }, [focus])

  const onTabKeyDown = (event) => {
    const index = TABS.indexOf(tab)
    const next =
      event.key in ARROWS
        ? (index + ARROWS[event.key] + TABS.length) % TABS.length
        : { Home: 0, End: TABS.length - 1 }[event.key]
    if (next === undefined) return
    event.preventDefault()
    onTab(TABS[next])
    event.currentTarget.querySelector(`[data-tab="${TABS[next]}"]`)?.focus()
  }

  const left = status ? Math.max(0, status.limitPerHour - status.usedThisHour) : 0
  return (
    <section
      ref={root}
      role="dialog"
      aria-modal="false"
      aria-labelledby={`${id}-title`}
      className="ai-ui ai-drawer"
      style={style}
    >
      <div className="ai-drawer-head">
        <div className="min-w-0">
          <h2 id={`${id}-title`} className="ai-title">
            {t('drawer.title')}
          </h2>
          {status?.enabled && (
            <p className="ai-muted text-xs tabular-nums">
              {t('drawer.left', { left, limit: status.limitPerHour })}
            </p>
          )}
        </div>
        <button
          type="button"
          className="ai-icon-btn"
          aria-label={t('drawer.close')}
          onClick={onClose}
        >
          <CloseIcon />
        </button>
      </div>
      <div
        role="tablist"
        aria-label={t('drawer.tabs.label')}
        className="ai-tabs"
        onKeyDown={onTabKeyDown}
      >
        {TABS.map((name) => (
          <button
            key={name}
            id={`${id}-tab-${name}`}
            data-tab={name}
            type="button"
            role="tab"
            aria-selected={tab === name}
            aria-controls={`${id}-panel`}
            tabIndex={tab === name ? 0 : -1}
            className="ai-tab"
            onClick={() => onTab(name)}
          >
            {t(`drawer.tabs.${name}`)}
          </button>
        ))}
      </div>
      <div
        id={`${id}-panel`}
        role="tabpanel"
        aria-labelledby={`${id}-tab-${tab}`}
        className="ai-drawer-body"
      >
        {status?.enabled === false && (
          <p role="status" className="ai-notice">
            {t('drawer.notConfigured')}
          </p>
        )}
        {children}
      </div>
      <p className="ai-drawer-foot">{t('drawer.disclaimer')}</p>
    </section>
  )
}
