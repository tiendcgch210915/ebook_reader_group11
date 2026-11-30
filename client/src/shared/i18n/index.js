import i18n from 'i18next'
import { initReactI18next } from 'react-i18next'
import { z } from 'zod'
import { en, vi } from 'zod/locales'
import commonEn from './locales/en.json'
import commonVi from './locales/vi.json'

const resources = { en: { common: commonEn }, vi: { common: commonVi } }
const namespaces = new Set(['common'])
const features = import.meta.glob('/src/features/*/locales/*.json', { eager: true })

for (const [path, module] of Object.entries(features)) {
  const [, feature, language] = path.match(/\/features\/([^/]+)\/locales\/([^/]+)\.json$/)
  if (Object.hasOwn(resources, language)) {
    resources[language][feature] = module.default
    namespaces.add(feature)
  }
}

i18n.on('languageChanged', (language) => {
  document.documentElement.lang = language
  localStorage.setItem('lang', language)
  z.config(language === 'vi' ? vi() : en())
})

i18n.use(initReactI18next).init({
  resources,
  ns: [...namespaces],
  defaultNS: 'common',
  supportedLngs: ['vi', 'en'],
  lng: localStorage.getItem('lang') === 'en' ? 'en' : 'vi',
  fallbackLng: 'en',
  initAsync: false,
  interpolation: { escapeValue: false },
})

window.addEventListener('storage', ({ key, newValue }) => {
  if (key === 'lang' && (newValue === 'en' || newValue === 'vi') && i18n.language !== newValue) {
    i18n.changeLanguage(newValue)
  }
})

export default i18n
