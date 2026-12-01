export const TOKEN_KEY = 'token'

export class ApiError extends Error {
  constructor(status, message, errors, code, body) {
    super(message)
    this.name = 'ApiError'
    this.status = status
    this.code = code
    this.errors = errors // { tênTrường: ['thông báo'] } từ server, dùng cho setError của form
    this.body = body // cả thân lỗi JSON (null nếu không phải JSON), cho API trả thêm trường riêng
  }
}

function networkFailure(error) {
  if (error.name === 'AbortError') throw error
  throw new ApiError(0, 'Network error', undefined, 'NETWORK_ERROR')
}

// Mọi lời gọi API đều đi qua hàm này (không dùng axios). path tính từ /api, ví dụ apiFetch('/books?page=1').
// Tự gắn JWT; body là object → gửi JSON (FormData thì gửi nguyên); lỗi → ném ApiError.
export async function apiFetch(path, { method = 'GET', body, headers, ...rest } = {}) {
  const token = localStorage.getItem(TOKEN_KEY)
  const isForm = body instanceof FormData

  const res = await fetch(`/api${path}`, {
    method,
    headers: {
      ...(body && !isForm && { 'Content-Type': 'application/json' }),
      ...(token && { Authorization: `Bearer ${token}` }),
      ...headers,
    },
    body: body && !isForm ? JSON.stringify(body) : body,
    ...rest,
  }).catch(networkFailure)

  const data =
    res.status === 204
      ? null
      : await res.json().catch((error) => {
          if (error.name === 'SyntaxError') return null
          return networkFailure(error)
        })

  if (!res.ok) {
    if (res.status === 401 && token && token === localStorage.getItem(TOKEN_KEY)) {
      window.dispatchEvent(new Event('auth:expired'))
    }
    throw new ApiError(
      res.status,
      data?.message ?? 'Request failed',
      data?.errors,
      data?.code,
      data,
    )
  }
  return data
}
