import { Button } from './Button.jsx'

// Trạng thái "error": <ErrorBox error={error} onRetry={refetch} />
export function ErrorBox({ error, onRetry }) {
  return (
    <div
      role="alert"
      className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700"
    >
      <p>{error?.message ?? 'Có lỗi xảy ra, vui lòng thử lại'}</p>
      {onRetry && (
        <Button variant="secondary" className="mt-2" onClick={onRetry}>
          Thử lại
        </Button>
      )}
    </div>
  )
}
