import { useEffect, useRef, useState } from 'react'

interface Props {
  disabled: boolean
  onRecording: (audio: Blob) => void
  onBlocked: () => void
}

// Sarvam accepts at most 30 seconds in one request.
const MAX_MILLISECONDS = 28_000

/** Records speech for the message box. Nothing is sent to Asha from here. */
export default function MicButton({ disabled, onRecording, onBlocked }: Props) {
  const recorder = useRef<MediaRecorder | null>(null)
  const [recording, setRecording] = useState(false)

  useEffect(() => () => recorder.current?.stream.getTracks().forEach((track) => track.stop()), [])

  async function start() {
    let stream: MediaStream
    try {
      stream = await navigator.mediaDevices.getUserMedia({ audio: true })
    } catch {
      onBlocked()
      return
    }
    const chunks: Blob[] = []
    const active = new MediaRecorder(stream)
    const timer = setTimeout(() => active.stop(), MAX_MILLISECONDS)
    active.ondataavailable = (event) => chunks.push(event.data)
    active.onstop = () => {
      clearTimeout(timer)
      stream.getTracks().forEach((track) => track.stop())
      setRecording(false)
      onRecording(new Blob(chunks, { type: active.mimeType }))
    }
    recorder.current = active
    active.start()
    setRecording(true)
  }

  return (
    <button
      type="button"
      disabled={disabled}
      onClick={() => (recording ? recorder.current?.stop() : void start())}
      aria-label={recording ? 'Stop recording' : 'Speak to write a message'}
      title={recording ? 'Stop recording' : 'Speak to write a message'}
      className={`flex min-h-12 min-w-12 items-center justify-center gap-2 rounded-full px-3 disabled:opacity-50 ${
        recording ? 'bg-buransh font-semibold text-white' : 'bg-mist hover:bg-[#c3d7d6]'
      }`}
    >
      {recording ? (
        <>
          <span className="size-3 animate-pulse rounded-xs bg-white" /> Stop
        </>
      ) : (
        <svg viewBox="0 0 24 24" className="size-6" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
          <rect x="9" y="3" width="6" height="11" rx="3" />
          <path d="M5 11a7 7 0 0 0 14 0M12 18v3" />
        </svg>
      )}
    </button>
  )
}
