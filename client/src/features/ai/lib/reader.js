// The reader renders one chapter as <main> … <section> [toolbar role="group"] … <article>
// <p data-p={index}> … </article>, and F5 docks its player as a fixed .audio-bar at the bottom.

export const findArticle = () => document.querySelector('main article')

export const toolbarElement = () =>
  findArticle()?.closest('section')?.querySelector(':scope > [role="group"]') ?? null

// paragraph is 1-based (as in citations); data-p is 0-based.
export const findParagraph = (paragraph) =>
  findArticle()?.querySelector(`[data-p="${paragraph - 1}"]`) ?? null

// The free band of the screen, in pixels: below the sticky site header and reader toolbar
// (top) and above the audio bar (bottom = the height it covers at the bottom of the screen).
export function readerBand() {
  const header = document.querySelector('header')?.getBoundingClientRect().bottom ?? 0
  const toolbar = toolbarElement()?.getBoundingClientRect().bottom ?? 0
  const bar = document.querySelector('.audio-bar')?.getBoundingClientRect()
  const barTop = bar?.height ? bar.top : window.innerHeight
  return {
    top: Math.round(Math.max(0, header, toolbar)),
    bottom: Math.round(Math.max(0, window.innerHeight - barTop)),
  }
}
