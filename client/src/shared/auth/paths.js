export function homePathFor(role) {
  return role === 'ADMIN' ? '/admin/books' : '/'
}

export function safeReturnTo(from) {
  const origin = window.location.origin
  let path = from
  if (typeof from === 'object' && from !== null) {
    if (typeof from.pathname !== 'string' || (from.origin && from.origin !== origin)) return null
    path = from.pathname + (from.search ?? '') + (from.hash ?? '')
  }
  if (typeof path !== 'string' || !path.startsWith('/') || path.startsWith('//')) return null

  try {
    const url = new URL(path, origin)
    const pathname = decodeURIComponent(url.pathname)
    if (url.origin !== origin || pathname.startsWith('//') || pathname.includes('\\')) return null
    if (/^\/(login|register)\/*$/i.test(pathname)) return null
    return url.href.slice(origin.length)
  } catch {
    return null
  }
}
