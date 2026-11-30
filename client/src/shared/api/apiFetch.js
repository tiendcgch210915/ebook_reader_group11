export const TOKEN_KEY = 'token'

export class ApiError extends Error {
  constructor(status, message, errors) {
    super(message)
    this.name = 'ApiError'
    this.status = status
    this.errors = errors // { tênTrường: ['thông báo'] } từ server, dùng cho setError của form
  }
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
  })

  const data = res.status === 204 ? null : await res.json().catch(() => null)

  if (!res.ok) {
    if (res.status === 401 && token) window.dispatchEvent(new Event('auth:expired'))
    throw new ApiError(res.status, data?.message ?? 'Có lỗi xảy ra, vui lòng thử lại', data?.errors)
  }
  return data
}
