import { useTranslation } from 'react-i18next'
import { Link } from 'react-router'
import { Button, ErrorBox } from '../../../shared/ui/index.js'
import { BookCard } from '../../catalog/components/BookCard.jsx'
import { useElapsed } from '../hooks/useElapsed.js'
import { plainText } from '../lib/text.js'

function Pending({ started, t }) {
  const seconds = useElapsed(started)
  return (
    <div role="status">
      <p>
        {t('recommend.loading')}{' '}
        <span aria-hidden="true">{t('recommend.seconds', { count: seconds })}</span>
      </p>
      <div
        aria-hidden="true"
        className="mt-2 h-2 w-3/4 rounded bg-(--ai-rule) motion-safe:animate-pulse"
      />
    </div>
  )
}

function Card({ book, reason, t, onFollow }) {
  return (
    <li className="space-y-2 border-t border-(--ai-rule) pt-3">
      <BookCard book={book} compact onClick={onFollow} />
      {reason && <p className="wrap-anywhere">{t('recommend.reason', { reason })}</p>}
      <Link
        className="inline-flex rounded font-semibold text-(--ai-accent) underline focus-visible:outline-2 focus-visible:outline-offset-2"
        aria-label={t('recommend.readBook', { title: book.title })}
        onClick={onFollow}
        to={`/read/${book.id}`}
      >
        {t('recommend.read')}
      </Link>
    </li>
  )
}

function Answer({ result, t, onFollow }) {
  if (result.status === 'support') return <p>{t('recommend.support')}</p>
  if (result.status === 'none')
    return (
      <>
        <h3 className="font-semibold">{t('recommend.none')}</h3>
        <p>{plainText(result.message) || t('recommend.noneHint')}</p>
      </>
    )
  const count = result.items.length
  return (
    <>
      <h3 className="font-semibold">{t('recommend.found', { count })}</h3>
      {result.message && <p>{plainText(result.message)}</p>}
      <ul role="list" className="space-y-3">
        {result.items.map(({ book, reason }) => (
          <Card
            key={book.id}
            book={book}
            reason={plainText(reason ?? '')}
            t={t}
            onFollow={onFollow}
          />
        ))}
      </ul>
    </>
  )
}

export function RecommendTurn({ turn, other, busy, minutes, onOthers, onRetry, onFollow }) {
  const { i18n } = useTranslation('ai')
  const { request, error, result } = turn
  const t = i18n.getFixedT(request.lang, 'ai')
  const rateLimited = error?.code === 'AI_RATE_LIMITED'
  return (
    <article lang={request.lang} className="space-y-2 break-words">
      <div className="ml-7 rounded-xl bg-[light-dark(#eef2ff,#312e81)] px-3 py-2">
        {request.mood && (
          <p className="font-semibold">
            <span aria-hidden="true">{'★'.repeat(request.mood)} </span>
            {t('recommend.rating', {
              count: request.mood,
              label: t(`recommend.moods.${request.mood - 1}`),
            })}
          </p>
        )}
        <p className="whitespace-pre-wrap">{request.message || t('recommend.noExtra')}</p>
      </div>
      <div className="space-y-2 rounded-xl border border-(--ai-rule) bg-(--ai-raised) p-3">
        {error ? (
          <>
            {rateLimited ? (
              <p role="alert">{t('rateLimited', { minutes })}</p>
            ) : request.lang === i18n.language ? (
              <ErrorBox error={error} />
            ) : (
              <p role="alert">{turn.errorMessage}</p>
            )}
            <Button disabled={busy} variant="secondary" onClick={onRetry}>
              {t('common:ui.retry')}
            </Button>
          </>
        ) : result ? (
          <Answer result={result} t={t} onFollow={onFollow} />
        ) : (
          <Pending started={turn.started} t={t} />
        )}
        {other && (
          <Button variant="secondary" disabled={busy} onClick={onOthers}>
            {t('recommend.others')}
          </Button>
        )}
      </div>
    </article>
  )
}
