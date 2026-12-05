import { useMutationState } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import { Button } from '../../../shared/ui/index.js'
import { aiKeys } from '../api.js'
import { useAskHistory } from '../lib/store.js'
import { AiError } from './AiError.jsx'
import { AnswerText } from './AnswerText.jsx'
import { LoadingSkeleton } from './LoadingSkeleton.jsx'

const MAX = 500
const EXAMPLES = ['example1', 'example2', 'example3']

function AnswerItem({ entry, onJump }) {
  const { t } = useTranslation('ai')
  const { question, result } = entry
  return (
    <li className="ai-card space-y-2">
      <p className="font-medium">
        <span className="sr-only">{t('ask.question')}: </span>
        {question}
      </p>
      {result.found ? (
        <AnswerText answer={result.answer} onJump={onJump} />
      ) : (
        <p className="ai-muted font-medium">{t('ask.notFound')}</p>
      )}
      {result.citations.length > 0 && (
        <div className="space-y-1">
          <h4 className="ai-label">{t('ask.sources')}</h4>
          <ul className="space-y-1.5">
            {result.citations.map((citation, index) => (
              <li key={index}>
                <button type="button" className="ai-source" onClick={() => onJump(citation)}>
                  <span className="ai-cite">
                    {t('ask.citation', { n: citation.chapterNo, p: citation.paragraph })}
                  </span>{' '}
                  <span className="ai-muted text-xs">
                    {t('chapterLabel', { n: citation.chapterNo, title: citation.chapterTitle })}
                  </span>
                  <span className="ai-source-quote">“{citation.quote}”</span>
                </button>
              </li>
            ))}
          </ul>
        </div>
      )}
    </li>
  )
}

// Ask tab: a question about the whole book; answers (last 10, newest first) cite paragraphs.
export function AskTab({ bookId, chapterId, mutation, draft, setDraft, jump, language, enabled, status }) {
  const { t } = useTranslation('ai')
  const history = useAskHistory(bookId)
  // Pending questions of this book, also one sent before a jump remounted the panel.
  const pendingSince = useMutationState({
    filters: { mutationKey: aiKeys.ask(bookId), status: 'pending' },
    select: (pendingMutation) => pendingMutation.state.submittedAt,
  })
  const number = new Intl.NumberFormat(language)
  const question = draft.trim()
  const pending = pendingSince.length > 0
  const canSend = enabled && !pending && question.length >= 3 && question.length <= MAX
  const send = () => {
    if (canSend)
      mutation.mutate({ chapterId, question, lang: language }, { onSuccess: () => setDraft('') })
  }

  return (
    <div className="space-y-4">
      <form
        className="space-y-2"
        onSubmit={(event) => {
          event.preventDefault()
          send()
        }}
      >
        <label htmlFor="ai-question" className="ai-label">
          {t('ask.label')}
        </label>
        <textarea
          id="ai-question"
          className="ai-textarea"
          rows={3}
          maxLength={MAX}
          value={draft}
          placeholder={t('ask.placeholder')}
          aria-describedby="ai-question-keys ai-question-count"
          onChange={(event) => setDraft(event.target.value)}
          onKeyDown={(event) => {
            if (event.key === 'Enter' && !event.shiftKey && !event.nativeEvent.isComposing) {
              event.preventDefault()
              send()
            }
          }}
        />
        <div className="flex items-center justify-between gap-2">
          <span id="ai-question-keys" className="ai-muted text-xs">
            {t('ask.keys')}
          </span>
          <span id="ai-question-count" className="ai-muted text-xs tabular-nums">
            {t('ask.counter', { n: number.format(draft.length), max: number.format(MAX) })}
          </span>
        </div>
        <Button
          type="submit"
          className="ai-btn ai-btn-primary"
          disabled={!canSend}
          loading={pending}
        >
          {t('ask.send')}
        </Button>
      </form>
      <div className="flex flex-wrap items-center gap-2">
        <span className="ai-muted text-xs">{t('ask.examples')}</span>
        {EXAMPLES.map((key) => (
          <button
            key={key}
            type="button"
            className="ai-example"
            onClick={() => setDraft(t(`ask.${key}`))}
          >
            {t(`ask.${key}`)}
          </button>
        ))}
      </div>
      {mutation.isError && <AiError error={mutation.error} status={status} />}
      {pending && <LoadingSkeleton startedAt={pendingSince[0]} />}
      {history.length > 0 ? (
        <ol className="space-y-3">
          {history.map((entry) => (
            <AnswerItem key={entry.id} entry={entry} onJump={jump} />
          ))}
        </ol>
      ) : (
        !pending && <p className="ai-muted text-sm">{t('ask.empty')}</p>
      )}
    </div>
  )
}
