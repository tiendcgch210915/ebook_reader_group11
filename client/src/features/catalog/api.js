import { apiFetch } from '../../shared/api/apiFetch.js'

export function booksQuery(params) {
  const query = new URLSearchParams(params)
  return {
    queryKey: ['catalog', 'books', params],
    queryFn: ({ signal }) => apiFetch(`/books?${query}`, { signal }),
  }
}

export function bookQuery(id) {
  return {
    queryKey: ['catalog', 'book', id],
    queryFn: ({ signal }) => apiFetch(`/books/${encodeURIComponent(id)}`, { signal }),
  }
}

export function genresQuery() {
  return {
    queryKey: ['catalog', 'genres'],
    queryFn: ({ signal }) => apiFetch('/genres', { signal }),
  }
}
