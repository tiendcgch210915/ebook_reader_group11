const pending = new Map()

// Tải một script ngoài đúng một lần (Google / Facebook SDK); gọi lại với cùng src dùng lại kết quả.
export function loadScript(src) {
  if (!pending.has(src)) {
    pending.set(
      src,
      new Promise((resolve, reject) => {
        const script = document.createElement('script')
        script.src = src
        script.async = true
        script.onload = resolve
        script.onerror = () => {
          pending.delete(src)
          script.remove()
          reject(new Error(`Cannot load ${src}`))
        }
        document.head.append(script)
      }),
    )
  }
  return pending.get(src)
}