import { useEffect, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useSelectionRect } from '../hooks/useSelectionRect.js'

const LINGER_MS = 400

// The last non-empty value, kept for ms after it turns empty: a touch browser may clear the
// selection before the tap on the chip lands.
function useLingering(value, ms) {
  const [kept, setKept] = useState(value)
  useEffect(() => {
    const timer = setTimeout(() => setKept(value), value ? 0 : ms)
    return () => clearTimeout(timer)
  }, [value, ms])
  return value || kept
}

// A small "Explain" chip just below the selection. preventDefault on mousedown keeps the
// selection; the text is copied on pointerdown so a tap still has it.
export function SelectionChip({ text, insets, rightInset, onExplain }) {
  const { t } = useTranslation('ai')
  const shown = useLingering(text, LINGER_MS)
  const position = useSelectionRect(Boolean(shown), insets, rightInset)
  const pressed = useRef('')
  if (!shown || !position || position.hidden) return null
  return (
    <button
      type="button"
      className="ai-ui ai-chip"
      style={{ top: position.top, left: position.left }}
      aria-label={t('chip.label')}
      onMouseDown={(event) => event.preventDefault()}
      onPointerDown={() => {
        pressed.current = shown
      }}
      onClick={() => onExplain(pressed.current || shown)}
    >
      {t('chip.text')}
    </button>
  )
}
