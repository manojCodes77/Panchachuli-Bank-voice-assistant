import { useEffect, useRef, useState } from 'react'

interface Props {
  busy: boolean
  onRecording: (audio: Blob) => void
  onBlocked: () => void
}

// Sarvam accepts at most 30 seconds in one request.
const MAX_MILLISECONDS = 28_000

export default function MicButton({ busy, onRecording, onBlocked }: Props) {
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
      disabled={busy}
      onClick={() => (recording ? recorder.current?.stop() : void start())}
      className={`min-h-11 rounded-lg px-4 disabled:opacity-50 ${
        recording ? 'bg-red-700 text-white' : 'border border-slate-400 bg-white'
      }`}
    >
      {recording ? 'Stop' : 'Speak'}
    </button>
  )
}
