import { useTranslation } from 'react-i18next'
import { useLanguage } from '../../../shared/i18n/useLanguage.js'

export function SettingsPage() {
  const { t } = useTranslation('settings')
  const { language, setLanguage } = useLanguage()

  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <h1 className="text-2xl font-bold">{t('title')}</h1>
      <section className="rounded-xl border border-slate-200 bg-white p-5">
        <fieldset className="space-y-2">
          <legend className="mb-2 text-lg font-semibold">{t('language')}</legend>
          {['en', 'vi'].map((code) => (
            <label
              key={code}
              className="flex cursor-pointer items-center gap-3 rounded-lg border border-slate-200 px-4 py-3"
            >
              <input
                type="radio"
                name="language"
                value={code}
                checked={language === code}
                onChange={() => setLanguage(code)}
                className="accent-indigo-600"
              />
              <span lang={code}>{t(`languages.${code}`)}</span>
            </label>
          ))}
        </fieldset>
      </section>
    </div>
  )
}
