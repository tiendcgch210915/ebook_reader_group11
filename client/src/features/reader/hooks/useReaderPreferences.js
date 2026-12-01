import { useLayoutEffect, useState } from 'react'

function initialSize() {
  const size = Number(localStorage.getItem('reader:fontSize'))
  return size >= 14 && size <= 28 && size % 2 === 0 ? size : 18
}

export function useReaderPreferences() {
  const [fontSize, setFontSize] = useState(initialSize)
  const [theme, setTheme] = useState(() =>
    localStorage.getItem('reader:theme') === 'dark' ? 'dark' : 'light',
  )

  useLayoutEffect(() => {
    localStorage.setItem('reader:fontSize', String(fontSize))
  }, [fontSize])

  useLayoutEffect(() => {
    localStorage.setItem('reader:theme', theme)
    const shell = document.querySelector('main')?.parentElement
    if (!shell) return
    const { backgroundColor, colorScheme } = shell.style
    shell.style.backgroundColor =
      theme === 'dark' ? 'var(--color-slate-950)' : 'var(--color-slate-50)'
    shell.style.colorScheme = theme
    return () => {
      shell.style.backgroundColor = backgroundColor
      shell.style.colorScheme = colorScheme
    }
  }, [theme])

  useLayoutEffect(() => {
    const previous = history.scrollRestoration
    history.scrollRestoration = 'manual'
    return () => {
      history.scrollRestoration = previous
    }
  }, [])

  return { fontSize, setFontSize, theme, setTheme }
}
