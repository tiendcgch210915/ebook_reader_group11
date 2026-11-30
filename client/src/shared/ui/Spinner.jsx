const sizes = { sm: 'h-4 w-4 border-2', md: 'h-8 w-8 border-4' }

export function Spinner({ size = 'md', label = 'Đang tải…' }) {
  return (
    <span role="status" aria-label={label} className="inline-flex items-center justify-center">
      <span
        className={`${sizes[size]} animate-spin rounded-full border-slate-300 border-t-indigo-600`}
      />
    </span>
  )
}
