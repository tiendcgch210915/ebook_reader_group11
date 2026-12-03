import { Fragment } from 'react'
import { useTranslation } from 'react-i18next'
import { plainText, splitMarkers } from '../lib/text.js'

// An answer as plain text in which every [N.P] marker becomes a "Ch. N ¶P" chip that jumps to
// that paragraph.
export function AnswerText({ answer, onJump }) {
  const { t } = useTranslation('ai')
  return (
    <p className="ai-answer">
      {splitMarkers(plainText(answer)).map((part, index) =>
        part.text !== undefined ? (
          <Fragment key={index}>{part.text}</Fragment>
        ) : (
          <button
            key={index}
            type="button"
            className="ai-cite"
            aria-label={t('ask.citationLabel', { n: part.chapterNo, p: part.paragraph })}
            onClick={() => onJump(part)}
          >
            {t('ask.citation', { n: part.chapterNo, p: part.paragraph })}
          </button>
        ),
      )}
    </p>
  )
}
