import { useQuery } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import { Link } from 'react-router'
import { useAuth } from '../../../shared/auth/useAuth.js'
import { Button } from '../../../shared/ui/index.js'
import { progressQuery } from '../api.js'

export function ReadingAction({ bookId, chapters, unavailable = false }) {
  const { t, i18n } = useTranslation('reader')
  const { user } = useAuth()
  const progress = useQuery({
    ...progressQuery(user?.id, bookId),
    enabled: Boolean(user) && !unavailable,
  })
  const saved = progress.data
  const chapter = chapters?.find(({ chapterNo }) => chapterNo === saved?.chapterNo)
  const number = new Intl.NumberFormat(i18n.language)

  if (unavailable) {
    return (
      <Button disabled aria-describedby="catalog-no-chapters">
        {t('catalog:detail.read')}
      </Button>
    )
  }

  return (
    <div className="min-w-0 space-y-2">
      <Link
        to={`/read/${bookId}`}
        className="inline-flex min-h-11 max-w-full items-center justify-center rounded-lg bg-indigo-600 px-4 py-2 text-center text-sm font-medium text-white transition hover:bg-indigo-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-700"
      >
        {t(saved ? 'continueReading' : 'catalog:detail.read')}
      </Link>
      {saved && (
        <p className="text-sm wrap-anywhere text-slate-600">
          {t('savedChapter', { n: number.format(saved.chapterNo) })}
          {chapter && ` · ${chapter.title}`}
        </p>
      )}
    </div>
  )
}
