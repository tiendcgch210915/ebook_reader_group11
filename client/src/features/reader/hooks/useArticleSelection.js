import { useEffect, useState } from 'react'

export function useArticleSelection(article) {
  const [selectedText, setSelectedText] = useState('')
  useEffect(() => {
    function update() {
      const selection = window.getSelection()
      const inside =
        selection?.rangeCount &&
        article.current?.contains(selection.getRangeAt(0).commonAncestorContainer)
      setSelectedText(inside ? selection.toString().trim().slice(0, 2000) : '')
    }
    document.addEventListener('selectionchange', update)
    return () => document.removeEventListener('selectionchange', update)
  }, [article])
  return selectedText
}
