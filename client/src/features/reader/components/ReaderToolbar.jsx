import { useTranslation } from 'react-i18next'
import { Link } from 'react-router'

const control =
  'inline-flex min-h-9 shrink-0 items-center justify-center rounded-md border border-current/25 px-2 text-sm font-medium hover:bg-indigo-400/10 focus-visible:outline-2 focus-visible:outline-indigo-500 disabled:opacity-40'

export function ReaderToolbar({
  book,
  chapter,
  chapters,
  prev,
  next,
  navigateChapter,
  preferences,
  changeSize,
}) {
  const { t, i18n } = useTranslation('reader')
  const { fontSize, theme, setTheme } = preferences
  const number = new Intl.NumberFormat(i18n.language)
  return (
    <div
      role="group"
      aria-label={t('toolbar')}
      className="mx-auto flex w-full max-w-4xl flex-wrap items-center gap-1.5"
    >
      <Link
        to={`/books/${book.id}`}
        title={book.title}
        className="min-w-0 basis-full truncate rounded-sm text-sm font-semibold underline-offset-4 hover:underline sm:mr-auto sm:basis-auto"
      >
        {book.title}
      </Link>
      <div className="flex min-w-0 flex-1 items-center gap-1 sm:max-w-sm">
        <button
          className={control}
          aria-label={t('previous')}
          disabled={!prev}
          onClick={() => navigateChapter(prev)}
        >
          ‹
        </button>
        <select
          aria-label={t('chooseChapter')}
          value={chapter.chapterNo}
          onChange={(event) =>
            navigateChapter(chapters.find((item) => item.chapterNo === Number(event.target.value)))
          }
          className="h-9 min-w-0 flex-1 rounded-md border border-current/25 bg-transparent px-1 text-sm"
        >
          {chapters.map((item) => (
            <option key={item.chapterNo} value={item.chapterNo}>
              {t('chapterLabel', { n: number.format(item.chapterNo), title: item.title })}
            </option>
          ))}
        </select>
        <button
          className={control}
          aria-label={t('next')}
          disabled={!next}
          onClick={() => navigateChapter(next)}
        >
          ›
        </button>
      </div>
      <div className="flex basis-full flex-wrap items-center gap-1 sm:basis-auto">
        <button
          className={control}
          aria-label={t('smaller')}
          disabled={fontSize <= 14}
          onClick={() => changeSize(fontSize - 2)}
        >
          {t('decreaseGlyph')}
        </button>
        <output aria-label={t('fontSize')} className="min-w-10 text-center text-sm tabular-nums">
          {t('pixels', { n: number.format(fontSize) })}
        </output>
        <button
          className={control}
          aria-label={t('larger')}
          disabled={fontSize >= 28}
          onClick={() => changeSize(fontSize + 2)}
        >
          {t('increaseGlyph')}
        </button>
        <button className={control} disabled={fontSize === 18} onClick={() => changeSize(18)}>
          {t('reset')}
        </button>
        <button
          className={control}
          aria-pressed={theme === 'dark'}
          onClick={() => setTheme(theme === 'light' ? 'dark' : 'light')}
        >
          {t('darkMode')}
        </button>
      </div>
    </div>
  )
}
