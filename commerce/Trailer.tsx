import { useEffect, useRef } from 'react'
import { X } from 'lucide-react'
import { showcase } from './data'

export const hasTrailer = showcase
export function Trailer({ close }: { close: () => void }) {
  const ref = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    const el = ref.current!
    el.showModal()
    return () => el.close()
  }, [])
  const portrait = matchMedia('(orientation:portrait)').matches
  return (
    <dialog
      ref={ref}
      className="screening"
      aria-label="Daybook trailer"
      onCancel={close}
      onClick={(e) => {
        if (e.target === ref.current) close()
      }}
    >
      <button className="icon" aria-label="Close trailer" onClick={close}>
        <X />
      </button>
      <video
        src={portrait ? '/daybook-vertical.mp4' : '/daybook.mp4'}
        playsInline
        autoPlay
        controls
        preload="metadata"
        poster="/preview.png"
      >
        <track kind="captions" src="/daybook.vtt" srcLang="en" label="English" />
      </video>
    </dialog>
  )
}
