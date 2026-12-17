// Citations count paragraphs from 1. The reader numbers DOM paragraphs from 0.
export const findParagraph = (paragraph) =>
  document.querySelector(`[data-reader-text] [data-p="${paragraph - 1}"]`)
