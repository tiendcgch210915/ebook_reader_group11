import { useTranslation } from 'react-i18next'
import { Button } from '../../../shared/ui/index.js'

export function Pagination({ page, pageCount, onPageChange }) {
  const { t, i18n } = useTranslation('catalog')
  if (pageCount === 0 || (pageCount === 1 && page === 1)) return null

  const formatter = new Intl.NumberFormat(i18n.language)
  const start = Math.max(2, Math.min(page - 1, pageCount - 3))
  const end = Math.min(start + 2, pageCount - 1)
  const pages = [1]
  for (let number = start; number <= end; number += 1) pages.push(number)
  if (pageCount > 1) pages.push(pageCount)

  function goToPage(number) {
    if (number === page) return
    onPageChange(number)
    window.scrollTo({ top: 0 })
  }

  return (
    <nav aria-label={t('pagination.label')} className="flex flex-wrap justify-center gap-1.5">
      <Button
        variant="secondary"
        disabled={page <= 1}
        onClick={() => goToPage(Math.min(page - 1, pageCount))}
      >
        {t('pagination.previous')}
      </Button>
      {pages.map((number, index) => (
        <span key={number} className="inline-flex items-center gap-1.5">
          {index > 0 && number - pages[index - 1] > 1 && <span aria-hidden="true">…</span>}
          <Button
            variant={number === page ? 'primary' : 'secondary'}
            className="min-w-10 justify-center px-2"
            aria-current={number === page ? 'page' : undefined}
            aria-label={t('pagination.page', { n: formatter.format(number) })}
            onClick={() => goToPage(number)}
          >
            {formatter.format(number)}
          </Button>
        </span>
      ))}
      <Button variant="secondary" disabled={page >= pageCount} onClick={() => goToPage(page + 1)}>
        {t('pagination.next')}
      </Button>
    </nav>
  )
}
