import { useEffect, useRef, useState } from 'react'
import { Play, X } from 'lucide-react'
import { showcase } from './data'

export const hasTrailer = showcase
export function Trailer({ close }: { close: () => void }) {
  const ref = useRef<HTMLDialogElement>(null)
  const video = useRef<HTMLVideoElement>(null)
  const [started, setStarted] = useState(false)
  const [portrait] = useState(() => matchMedia('(orientation:portrait)').matches)
  const source = portrait ? '/moizboard-vertical' : '/moizboard'
  useEffect(() => {
    const el = ref.current!
    el.showModal()
    return () => el.close()
  }, [])
  return (
    <dialog
      ref={ref}
      className="screening"
      aria-label="Moizboard walkthrough"
      onCancel={close}
      onClick={(e) => {
        if (e.target === ref.current) close()
      }}
    >
      <button className="icon" aria-label="Close walkthrough" onClick={close}>
        <X />
      </button>
      <video
        ref={video}
        src={source + '.mp4'}
        playsInline
        autoPlay
        controls={started}
        onPlay={() => setStarted(true)}
        onError={() => setStarted(true)}
        preload="metadata"
        poster={source + '.jpg'}
      >
        <track kind="captions" src="/moizboard.vtt" srcLang="en" label="English" />
      </video>
      {!started && (
        <button
          className="start-film"
          onClick={() => video.current?.play().catch(() => setStarted(true))}
        >
          <span>
            <Play size={18} fill="currentColor" /> Play walkthrough
          </span>
        </button>
      )}
    </dialog>
  )
}
