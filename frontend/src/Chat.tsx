import { useEffect, useRef, useState, type FormEvent, type KeyboardEvent } from 'react'
import { sendMessage, sendSelfie, speechToText, type ChatReply } from './api'
import Celebration from './Celebration'
import DemoNote from './DemoNote'
import { LANGUAGES } from './languages'
import { LiveTalk, type TalkState } from './LiveTalk'
import Logo from './Logo'
import MicButton from './MicButton'
import SelfieCamera from './SelfieCamera'

interface Props {
  demo: boolean
  visible: boolean
  startTalking: boolean
  hasAccount: boolean
  onOpened: (accountNumber: string | null) => void
}

interface Message {
  from: 'user' | 'assistant'
  text: string
}

const GREETING =
  "नमस्ते! I'm Asha from Panchachuli Bank. I can open your savings account right here. " +
  'Talk to me in English, Hindi or nine more Indian languages, whichever you like. Shall we start?'
// Shown until the first reply brings the real progress. The names come from the server.
const STEPS = ['Mobile number', 'Account type', 'Aadhaar', 'PAN', 'Personal details', 'Selfie', 'Account opened']

const SERVER_PROBLEM = 'The bank server did not answer. Please try again.'
const NOT_HEARD = 'I could not hear anything. Please try again.'
const MIC_BLOCKED = 'Allow the microphone in your browser settings to speak.'
const MAX_MESSAGE_LENGTH = 2000

const TALK_TEXT: Record<TalkState, string> = {
  off: '',
  listening: 'Listening. Speak, then pause.',
  thinking: 'One moment',
  speaking: 'Asha is speaking',
}

export default function Chat({ demo, visible, startTalking, hasAccount, onOpened }: Props) {
  const [messages, setMessages] = useState<Message[]>([{ from: 'assistant', text: GREETING }])
  const [progress, setProgress] = useState<Record<string, boolean>>(
    Object.fromEntries(STEPS.map((step) => [step, false])),
  )
  const [camera, setCamera] = useState(false)
  const [otp, setOtp] = useState<string | null>(null)
  const [problem, setProblem] = useState<string | null>(null)
  const [draft, setDraft] = useState('')
  const [busy, setBusy] = useState(false)
  const [writing, setWriting] = useState(false)
  const [talk, setTalk] = useState<TalkState>('off')
  const [celebrating, setCelebrating] = useState<{ reply: string; number: string | null } | null>(null)
  // The live conversation calls back later, so it reads the latest reply from here.
  const last = useRef<ChatReply | null>(null)
  const live = useRef<LiveTalk | null>(null)
  const orb = useRef<HTMLSpanElement>(null)
  const box = useRef<HTMLTextAreaElement>(null)
  const end = useRef<HTMLDivElement>(null)

  useEffect(() => {
    end.current?.scrollIntoView({ block: 'nearest' })
  }, [messages, problem, otp, busy, camera])

  useEffect(() => {
    if (!visible) return
    if (startTalking) void startTalk()
    return () => live.current?.stop()
    // Only when the customer comes to or leaves this page.
    // oxlint-disable-next-line react/exhaustive-deps
  }, [visible, startTalking])

  /** Returns true for the reply that says the account was opened. */
  function show(answer: ChatReply) {
    const opened = answer.progress['Account opened'] && !last.current?.progress['Account opened']
    // Keep an unused OTP on screen until something new is verified.
    const verified = JSON.stringify(answer.progress) !== JSON.stringify(last.current?.progress)
    last.current = answer
    setProgress(answer.progress)
    setOtp((shown) => answer.demo_otp ?? (verified ? null : shown))
    setCamera((open) => (open || answer.open_camera) && !answer.progress.Selfie)
    setMessages((shown) => [...shown, { from: 'assistant', text: answer.reply }])
    if (opened) {
      const number = findAccountNumber(answer.reply)
      setCelebrating({ reply: answer.reply, number })
      onOpened(number)
    }
    return opened
  }

  /** Get one reply from Asha. In a live conversation she also says it. */
  async function ask(request: () => Promise<ChatReply>) {
    live.current?.hold()
    setBusy(true)
    setProblem(null)
    try {
      const answer = await request()
      const opened = show(answer)
      void live.current?.say(answer.reply, opened)
    } catch {
      setProblem(SERVER_PROBLEM)
      live.current?.listen()
    } finally {
      setBusy(false)
    }
  }

  function send(text: string) {
    setMessages((shown) => [...shown, { from: 'user', text }])
    return ask(() => sendMessage(text, last.current?.chat_id ?? null))
  }

  async function startTalk() {
    live.current?.stop()
    const conversation = new LiveTalk(setTalk, (audio) => void hear(audio), (level) => {
      orb.current?.style.setProperty('--level', String(level))
    })
    live.current = conversation
    setProblem(null)
    try {
      await conversation.start(last.current ? undefined : GREETING)
    } catch {
      setProblem(MIC_BLOCKED)
    }
  }

  /** Live conversation: what the customer said goes straight to Asha. */
  async function hear(audio: Blob) {
    const conversation = live.current
    try {
      const text = await speechToText(audio)
      // The customer may have ended the conversation or typed something in the meantime.
      if (conversation?.state !== 'thinking') return
      if (text) await send(text)
      else conversation.listen()
    } catch {
      setProblem(SERVER_PROBLEM)
      conversation?.listen()
    }
  }

  /** Message box: what the customer said becomes text they can correct before sending. */
  async function dictate(audio: Blob) {
    setWriting(true)
    setProblem(null)
    try {
      const text = await speechToText(audio)
      if (text) setDraft((written) => `${written} ${text}`.trim().slice(0, MAX_MESSAGE_LENGTH))
      else setProblem(NOT_HEARD)
    } catch {
      setProblem(SERVER_PROBLEM)
    } finally {
      setWriting(false)
      box.current?.focus()
    }
  }

  function submit(event?: FormEvent) {
    event?.preventDefault()
    const text = draft.trim()
    if (!text || busy || writing) return
    setDraft('')
    void send(text)
  }

  function onKey(event: KeyboardEvent) {
    if (event.key === 'Enter' && !event.shiftKey && !event.nativeEvent.isComposing) {
      event.preventDefault()
      submit()
    }
  }

  function finishCelebration() {
    live.current?.stop()
    setCelebrating(null)
    location.hash = '#account'
  }

  const steps = Object.entries(progress)
  const done = steps.filter(([, finished]) => finished).length
  const next = steps.find(([, finished]) => !finished)?.[0]

  return (
    <div hidden={!visible} className="h-dvh">
      {visible && celebrating && (
        <Celebration {...celebrating} speaking={talk !== 'off'} onDone={finishCelebration} />
      )}
      <div className="flex h-full flex-col bg-snow">
        <header className="flex items-center justify-between gap-4 bg-pine px-5 py-3 text-white md:px-8">
          <Logo />
          <nav className="flex gap-6">
            {hasAccount && (
              <a href="#account" className="py-2 whitespace-nowrap hover:underline">My account</a>
            )}
            <a href="#" className="py-2 whitespace-nowrap hover:underline max-sm:last:not-first:hidden">Home</a>
          </nav>
        </header>
        {demo && <DemoNote />}

        <div className="flex min-h-0 flex-1 flex-col md:flex-row">
          <aside aria-label="Account opening steps" className="shrink-0 bg-mist px-5 py-3 md:w-72 md:px-8 md:py-8">
            <p className="font-semibold md:font-title md:text-2xl">
              {next ? `${done} of ${steps.length} done` : 'Your account is open'}
              {next && <span className="font-normal md:hidden">. Next: {next}</span>}
            </p>
            <div className="mt-2 h-2 overflow-hidden rounded-full bg-white">
              <div
                className="h-full bg-buransh transition-[width] duration-500"
                style={{ width: `${(100 * done) / steps.length}%` }}
              />
            </div>
            <ol className="mt-6 hidden space-y-3 md:block">
              {steps.map(([name, finished]) => (
                <li key={name} className={`flex items-center gap-3 ${name === next ? 'font-semibold' : ''}`}>
                  <span
                    className={`grid size-6 shrink-0 place-items-center rounded-full text-sm ${
                      finished ? 'bg-pine text-white' : 'border-2 border-pine/50'
                    }`}
                  >
                    {finished && '✓'}
                  </span>
                  {name}
                  {finished && <span className="sr-only">done</span>}
                </li>
              ))}
            </ol>
          </aside>

          <main className="mx-auto flex min-h-0 w-full max-w-3xl flex-1 flex-col px-4 md:px-8">
            <section aria-live="polite" className="flex min-h-0 flex-1 flex-col gap-3 overflow-y-auto py-5">
              {messages.map((message, index) => (
                <p
                  key={index}
                  data-from={message.from}
                  className={`max-w-[85%] rounded-2xl px-4 py-2.5 leading-relaxed wrap-anywhere whitespace-pre-line ${
                    message.from === 'user'
                      ? 'self-end rounded-br-sm bg-pine text-white'
                      : 'self-start rounded-bl-sm bg-white'
                  }`}
                >
                  {message.text}
                </p>
              ))}
              {messages.length === 1 && talk === 'off' && (
                <div>
                  <p>Choose a language to start, or just write in it.</p>
                  <div className="mt-2 flex flex-wrap gap-2">
                    {LANGUAGES.map(({ code, name, ask: text }) => (
                      <button
                        key={code}
                        lang={code}
                        disabled={busy}
                        onClick={() => void send(text)}
                        className="min-h-11 rounded-full border border-pine/40 px-4 hover:bg-white"
                      >
                        {name}
                      </button>
                    ))}
                  </div>
                </div>
              )}
              {busy && (
                <p className="self-start rounded-2xl rounded-bl-sm bg-white px-4 py-2.5">
                  <span className="animate-pulse">Asha is thinking</span>
                </p>
              )}
              {otp && (
                <p className="self-center rounded-2xl bg-mist px-4 py-2.5 text-center">
                  No SMS is sent. Your OTP is <strong>{otp}</strong>
                </p>
              )}
              {problem && (
                <p role="alert" className="self-center rounded-2xl bg-[#fbe4e7] px-4 py-2.5 text-[#8a1428]">
                  {problem}
                </p>
              )}
              {visible && camera && (
                <SelfieCamera
                  busy={busy}
                  onPhoto={(photo) => void ask(() => sendSelfie(last.current!.chat_id, photo))}
                />
              )}
              <div ref={end} />
            </section>

            {talk !== 'off' && (
              <div className="mb-3 flex items-center gap-4 rounded-2xl bg-pine p-4 text-white">
                <span ref={orb} className="grid size-12 shrink-0 place-items-center" aria-hidden="true">
                  <span
                    className={`size-8 rounded-full transition-transform duration-75 ${
                      talk === 'listening' ? 'bg-white' : 'animate-pulse bg-[#f3b9a2]'
                    }`}
                    style={{ transform: 'scale(calc(1 + var(--level, 0) * 0.5))' }}
                  />
                </span>
                <p role="status" className="min-w-0 flex-1 font-semibold">{TALK_TEXT[talk]}</p>
                {talk === 'speaking' && (
                  <button onClick={() => live.current?.listen()} className="min-h-11 rounded-full px-3 underline">
                    Interrupt
                  </button>
                )}
                <button
                  onClick={() => live.current?.stop()}
                  className="min-h-11 rounded-full bg-buransh px-4 font-semibold whitespace-nowrap"
                >
                  End talk
                </button>
              </div>
            )}

            <form onSubmit={submit} className="mb-4 flex items-end gap-2 rounded-3xl bg-white p-2 shadow-sm">
              <textarea
                ref={box}
                rows={1}
                aria-label="Message"
                placeholder={writing ? 'Writing what you said' : 'Type a message'}
                maxLength={MAX_MESSAGE_LENGTH}
                value={draft}
                onChange={(event) => setDraft(event.target.value)}
                onKeyDown={onKey}
                className="field-sizing-content max-h-36 min-h-12 min-w-0 flex-1 resize-none rounded-2xl px-3 py-2.5"
              />
              {talk === 'off' && (
                <>
                  <MicButton
                    disabled={busy || writing}
                    onRecording={(audio) => void dictate(audio)}
                    onBlocked={() => setProblem(MIC_BLOCKED)}
                  />
                  {!draft && (
                    <button
                      type="button"
                      disabled={busy || writing}
                      onClick={() => void startTalk()}
                      className="min-h-12 rounded-full bg-pine px-4 font-semibold whitespace-nowrap text-white disabled:opacity-50"
                    >
                      Talk live
                    </button>
                  )}
                </>
              )}
              {draft && (
                <button
                  disabled={busy || writing || !draft.trim()}
                  className="min-h-12 rounded-full bg-buransh px-5 font-semibold text-white disabled:opacity-50"
                >
                  Send
                </button>
              )}
            </form>
          </main>
        </div>
      </div>
    </div>
  )
}

/** The reply is the only place that has the number: 12 digits, perhaps with spaces. */
function findAccountNumber(reply: string) {
  const numbers = reply.match(/\d(?:[ -]?\d)*/g) ?? []
  return numbers.map((text) => text.replace(/\D/g, '')).find((digits) => digits.length === 12) ?? null
}
