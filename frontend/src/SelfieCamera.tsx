import { useEffect, useRef, useState } from 'react'

interface Props {
  busy: boolean
  onPhoto: (photo: Blob) => void
}

export default function SelfieCamera({ busy, onPhoto }: Props) {
  const video = useRef<HTMLVideoElement>(null)
  const [state, setState] = useState<'starting' | 'ready' | 'blocked'>('starting')

  useEffect(() => {
    let stream: MediaStream | undefined
    let closed = false

    async function start() {
      try {
        stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'user' } })
        if (closed) stream.getTracks().forEach((track) => track.stop())
        else if (video.current) video.current.srcObject = stream
      } catch {
        if (!closed) setState('blocked')
      }
    }

    void start()
    return () => {
      closed = true
      stream?.getTracks().forEach((track) => track.stop())
    }
  }, [])

  function takePhoto() {
    const source = video.current
    if (!source) return
    const canvas = document.createElement('canvas')
    canvas.width = source.videoWidth
    canvas.height = source.videoHeight
    canvas.getContext('2d')?.drawImage(source, 0, 0)
    canvas.toBlob((photo) => photo && onPhoto(photo), 'image/jpeg', 0.9)
  }

  if (state === 'blocked') {
    return (
      <p className="text-center text-[#8a1428]">
        The camera is not available. Allow it in your browser settings, then reload the page.
      </p>
    )
  }

  return (
    <div className="flex items-center justify-center gap-4">
      <video
        ref={video}
        autoPlay
        playsInline
        muted
        onPlaying={() => setState('ready')}
        className="aspect-4/3 w-60 max-w-[55vw] rounded-xl bg-pine object-cover"
      />
      <button
        type="button"
        onClick={takePhoto}
        disabled={busy || state !== 'ready'}
        className="min-h-11 rounded-full bg-buransh px-5 font-semibold text-white disabled:opacity-50"
      >
        {busy ? 'Checking' : 'Take selfie'}
      </button>
    </div>
  )
}
