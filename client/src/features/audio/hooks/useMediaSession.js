import { useEffect } from 'react'

const supported = typeof navigator !== 'undefined' && 'mediaSession' in navigator

// Lock screen / headset controls for the MP3 player.
export function useMediaSession({ title, album, artist, cover, actions }) {
  useEffect(() => {
    if (!supported) return
    const session = navigator.mediaSession
    session.metadata = new MediaMetadata({
      title,
      album,
      artist,
      artwork: cover ? [{ src: new URL(cover, window.location.href).href }] : [],
    })
    const names = Object.keys(actions.current)
    for (const name of names) {
      try {
        session.setActionHandler(name, (details) => actions.current[name](details))
      } catch {
        // Older browsers reject actions they do not know.
      }
    }
    return () => {
      for (const name of names) {
        try {
          session.setActionHandler(name, null)
        } catch {
          // ignore
        }
      }
      session.metadata = null
      session.playbackState = 'none'
    }
  }, [title, album, artist, cover, actions])
}

export function setMediaPlaybackState(state) {
  if (supported) navigator.mediaSession.playbackState = state
}
