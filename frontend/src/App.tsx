import { useEffect, useRef, useState, type FormEvent } from 'react'
import { sendMessage, sendSelfie, speechToText, type ChatReply } from './api'
import MicButton from './MicButton'
import SelfieCamera from './SelfieCamera'

interface Message {
  from: 'user' | 'assistant'
  text: string
}

const SERVER_PROBLEM =
  'The bank server did not answer. Check that it is running, then try again.'
const MAX_MESSAGE_LENGTH = 2000

export default function App() {
  const [chatId, setChatId] = useState<string | null>(null)
  const [messages, setMessages] = useState<Message[]>([])
  const [progress, setProgress] = useState<Record<string, boolean>>({})
  const [camera, setCamera] = useState(false)
  const [otp, setOtp] = useState<string | null>(null)
  const [problem, setProblem] = useState<string | null>(null)
  const [draft, setDraft] = useState('')
  const [busy, setBusy] = useState(false)
  const end = useRef<HTMLDivElement>(null)

  useEffect(() => {
    end.current?.scrollIntoView({ block: 'nearest' })
  }, [messages, problem, otp])

  function show(answer: ChatReply) {
    setChatId(answer.chat_id)
    setProgress(answer.progress)
    // Keep an unused OTP on screen until something new is verified.
    const verified = JSON.stringify(answer.progress) !== JSON.stringify(progress)
    setOtp((shown) => answer.demo_otp ?? (verified ? null : shown))
    setCamera((open) => (open || answer.open_camera) && !answer.progress.Selfie)
    setMessages((shown) => [...shown, { from: 'assistant', text: answer.reply }])
  }

  /** Run one request at a time, and show a problem if it fails. */
  async function run(action: () => Promise<void>) {
    setBusy(true)
    setProblem(null)
    try {
      await action()
    } catch {
      setProblem(SERVER_PROBLEM)
    } finally {
      setBusy(false)
    }
  }

  async function ask(text: string) {
    setMessages((shown) => [...shown, { from: 'user', text }])
    show(await sendMessage(text, chatId))
  }

  function submit(event: FormEvent) {
    event.preventDefault()
    const text = draft.trim()
    if (!text || busy) return
    setDraft('')
    void run(() => ask(text))
  }

  const speak = (audio: Blob) =>
    run(async () => {
      const text = await speechToText(audio)
      if (text) await ask(text)
      else setProblem('I could not hear anything. Please try again.')
    })

  return (
    <main className="mx-auto flex h-dvh max-w-5xl flex-col gap-4 p-4 text-slate-800">
      <h1 className="text-2xl font-bold text-teal-900">Panchachuli Bank</h1>

      <div className="flex min-h-0 flex-1 flex-col gap-4 md:flex-row">
        <ol
          aria-label="Account opening steps"
          className="flex shrink-0 list-inside list-decimal flex-wrap gap-x-4 gap-y-1 text-sm md:w-56 md:flex-col md:gap-y-2 md:text-base"
        >
          {Object.entries(progress).map(([name, done]) => (
            <li key={name} className={done ? 'text-teal-900' : 'text-slate-600'}>
              {name}
              {done && <span className="text-teal-800"> ✓</span>}
            </li>
          ))}
        </ol>

        <section
          aria-live="polite"
          className="flex min-h-0 flex-1 flex-col gap-3 overflow-y-auto rounded-xl border border-slate-300 p-4"
        >
          {messages.length === 0 && (
            <p className="m-auto text-slate-600">Write or speak in Hindi, English, Gujarati or a mix.</p>
          )}
          {messages.map((message, index) => (
            <div
              key={index}
              data-from={message.from}
              className={`max-w-[80%] rounded-xl px-4 py-2.5 leading-relaxed wrap-anywhere ${
                message.from === 'user' ? 'self-end bg-teal-900 text-white' : 'self-start bg-slate-100'
              }`}
            >
              {message.text}
            </div>
          ))}
          {otp && (
            <p className="self-center rounded-xl bg-amber-100 px-4 py-2.5">
              Demo only, no SMS is sent. Your OTP is <strong>{otp}</strong>
            </p>
          )}
          {problem && (
            <p role="alert" className="self-center rounded-xl bg-red-50 px-4 py-2.5 text-red-800">
              {problem}
            </p>
          )}
          <div ref={end} />
        </section>
      </div>

      {camera && chatId && (
        <SelfieCamera
          busy={busy}
          onPhoto={(photo) => void run(async () => show(await sendSelfie(chatId, photo)))}
        />
      )}

      <form onSubmit={submit} className="flex gap-2">
        <input
          aria-label="Message"
          placeholder="I want to open a savings account"
          maxLength={MAX_MESSAGE_LENGTH}
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          className="min-h-11 min-w-0 flex-1 rounded-lg border border-slate-400 px-3"
        />
        <MicButton
          busy={busy}
          onRecording={(audio) => void speak(audio)}
          onBlocked={() => setProblem('Allow the microphone in your browser settings to speak.')}
        />
        <button
          disabled={busy || !draft.trim()}
          className="min-h-11 rounded-lg bg-teal-900 px-4 text-white disabled:opacity-50"
        >
          {busy ? 'Sending' : 'Send'}
        </button>
      </form>
    </main>
  )
}
