import { useState } from 'react'

export function BookThumb({ title, coverUrl }) {
  const [failed, setFailed] = useState(null)
  return (
    <div
      aria-hidden="true"
      className="flex aspect-2/3 w-16 shrink-0 items-center justify-center overflow-hidden rounded-md bg-indigo-50 text-2xl font-semibold text-indigo-800 sm:w-20"
    >
      {coverUrl && failed !== coverUrl ? (
        <img
          src={coverUrl}
          alt=""
          loading="lazy"
          className="size-full object-cover"
          onError={() => setFailed(coverUrl)}
        />
      ) : (
        Array.from(title.trim())[0]
      )}
    </div>
  )
}
