import { textToSpeech } from './api'

export type TalkState = 'off' | 'listening' | 'thinking' | 'speaking'

const CHECK_EVERY = 50 // milliseconds
const PAUSE_ENDS_TURN = 1400 // long enough to breathe between the digits of a number
const MIN_SPEECH = 200
const MAX_RECORDING = 28_000 // Sarvam accepts at most 30 seconds in one request
const RESTART_SILENCE = 8_000 // drop silence, so that it does not use up those 30 seconds

/** Hands-free conversation: listen until the customer pauses, hand over the audio, speak the reply. */
export class LiveTalk {
  state: TalkState = 'off'
  private stream?: MediaStream
  private context?: AudioContext
  private meter?: AnalyserNode
  /** Stops whatever is happening now, without handing over any audio. */
  private cancel = () => {}
  private onState: (state: TalkState) => void
  private onSpeech: (audio: Blob) => void
  private onLevel: (level: number) => void

  constructor(
    onState: (state: TalkState) => void,
    onSpeech: (audio: Blob) => void,
    onLevel: (level: number) => void,
  ) {
    this.onState = onState
    this.onSpeech = onSpeech
    this.onLevel = onLevel
  }

  /** Throws if the customer blocks the microphone. */
  async start(greeting?: string) {
    this.set('thinking')
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: { echoCancellation: true, noiseSuppression: true },
      })
      // stop() may have been called while the browser was asking for permission.
      if (this.is('off')) return stream.getTracks().forEach((track) => track.stop())
      this.stream = stream
      this.context = new AudioContext()
      this.meter = this.context.createAnalyser()
      this.context.createMediaStreamSource(stream).connect(this.meter)
    } catch (error) {
      this.stop()
      throw error
    }
    if (greeting) await this.say(greeting)
    else this.listen()
  }

  stop() {
    this.hold()
    this.set('off')
    this.stream?.getTracks().forEach((track) => track.stop())
    void this.context?.close()
    this.stream = this.context = this.meter = undefined
  }

  /** Neither listen nor speak while the bank works on something. */
  hold() {
    this.cancel()
    this.cancel = () => {}
    this.onLevel(0)
    if (!this.is('off')) this.set('thinking')
  }

  /** Speak, then listen again, or end after a goodbye. If speaking fails, the reply is on screen. */
  async say(text: string, goodbye = false) {
    if (this.is('off')) return
    const next = () => (goodbye ? this.stop() : this.listen())
    this.hold()
    let cancelled = false
    this.cancel = () => (cancelled = true)
    try {
      const audio = await this.context!.decodeAudioData(await textToSpeech(text))
      if (cancelled) return
      const voice = this.context!.createBufferSource()
      voice.buffer = audio
      voice.connect(this.context!.destination)
      this.cancel = () => {
        voice.onended = null
        voice.stop()
      }
      voice.onended = next
      voice.start()
      this.set('speaking')
    } catch {
      if (!cancelled) next()
    }
  }

  listen() {
    if (this.is('off')) return
    this.hold()
    const meter = this.meter!
    const samples = new Float32Array(meter.fftSize)
    const recorder = new MediaRecorder(this.stream!)
    const chunks: Blob[] = []
    let elapsed = 0
    let spoken = 0
    let silence = 0
    let noise = 0.01

    recorder.ondataavailable = (event) => chunks.push(event.data)
    const timer = setInterval(() => {
      meter.getFloatTimeDomainData(samples)
      const level = Math.sqrt(samples.reduce((sum, s) => sum + s * s, 0) / samples.length)
      this.onLevel(Math.min(1, level * 8))
      elapsed += CHECK_EVERY
      if (level > Math.max(0.012, noise * 2.5)) {
        spoken += CHECK_EVERY
        silence = 0
      } else {
        noise = noise * 0.95 + level * 0.05
        silence += CHECK_EVERY
        // A click or a cough is too short to be speech.
        if (silence > 500 && spoken < MIN_SPEECH) spoken = 0
      }
      const heard = spoken >= MIN_SPEECH
      if ((heard && silence >= PAUSE_ENDS_TURN) || elapsed >= MAX_RECORDING) {
        recorder.onstop = () => this.onSpeech(new Blob(chunks, { type: recorder.mimeType }))
        this.hold()
      } else if (!spoken && elapsed >= RESTART_SILENCE) {
        this.listen()
      }
    }, CHECK_EVERY)

    this.cancel = () => {
      clearInterval(timer)
      recorder.stop()
    }
    recorder.start()
    this.set('listening')
  }

  private is(state: TalkState) {
    return this.state === state
  }

  private set(state: TalkState) {
    this.state = state
    this.onState(state)
  }
}
