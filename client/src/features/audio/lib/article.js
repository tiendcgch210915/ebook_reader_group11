// The reader renders one chapter as <main> … <article lang> <p data-p={i}> … </article>.
// The player reads that DOM instead of receiving the text again.

export const findArticle = () => document.querySelector('[data-reader-text]')

export const articleParagraphs = () => [...(findArticle()?.querySelectorAll('[data-p]') ?? [])]

export const findParagraph = (index) => findArticle()?.querySelector(`[data-p="${index}"]`) ?? null

// Snapshots for useSyncExternalStore: primitives, so they are stable between renders.
export const subscribeNothing = () => () => {}
export const articleLanguage = () => findArticle()?.getAttribute('lang') ?? ''
export const articleParagraphCount = () => findArticle()?.querySelectorAll('[data-p]').length ?? 0
