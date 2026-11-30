# English and Vietnamese

Shared text lives in `shared/i18n/locales/{en,vi}.json` under the default namespace `common`.
Each feature owns `features/<feature>/locales/{en,vi}.json`. Vite registers the folder name
as its namespace. Keep the same nested keys and interpolation variables in both languages.

- Use `useTranslation('reader')` inside reader components and `t('common:ui.retry')` for shared text.
- Group keys by purpose. Use camelCase for labels and validation keys, such as `actions.save`.
- Give Zod rules stable message keys, such as `reader:validation.chapterRequired`.
  Pass the key to `Input` or translate it while rendering. Existing errors then follow language changes.
- Put API codes under `errors`, for example `errors.CHAPTER_NOT_FOUND` in the owning feature.
  Keep codes unique across namespaces. Use `ErrorBox` or `getErrorMessage(error)` for API failures.
- Read the active locale with `useLanguage()`. Format dates and numbers with
  `Intl.DateTimeFormat(language)` and `Intl.NumberFormat(language)`.
- Use `chapterLabel` in the chapter UI's namespace. Set it to `Chapter {{n}} — {{title}}` in
  English and `Chương {{n}} — {{title}}` in Vietnamese. Pass the chapter number as `n` and
  the stored title as `title`. Stored titles do not include a chapter-number prefix.
