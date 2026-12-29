export interface ChatReply {
  chat_id: string
  reply: string
  progress: Record<string, boolean>
  open_camera: boolean
  demo_otp: string | null
}

const API_URL = import.meta.env.VITE_API_URL ?? 'http://localhost:8000'

async function request(path: string, body: BodyInit, contentType?: string): Promise<Response> {
  const response = await fetch(`${API_URL}/api${path}`, {
    method: 'POST',
    headers: contentType ? { 'Content-Type': contentType } : undefined,
    body,
  })
  if (!response.ok) throw new Error(`Request failed with status ${response.status}`)
  return response
}

async function post<T>(path: string, body: BodyInit, contentType?: string): Promise<T> {
  return (await request(path, body, contentType)).json() as Promise<T>
}

function form(name: string, file: Blob) {
  const data = new FormData()
  data.append(name, file, name)
  return data
}

/** True if the server works with an invented customer, so that nobody should enter real details. */
export const isDemo = async () => {
  const health = (await (await fetch(`${API_URL}/api/health`)).json()) as { identity_mode: string }
  return health.identity_mode === 'sample'
}

export const sendMessage = (message: string, chatId: string | null) =>
  post<ChatReply>('/chat', JSON.stringify({ message, chat_id: chatId }), 'application/json')

export const sendSelfie = (chatId: string, photo: Blob) =>
  post<ChatReply>(`/chat/${chatId}/selfie`, form('selfie', photo))

export const speechToText = async (audio: Blob) =>
  (await post<{ text: string }>('/speech-to-text', form('audio', audio))).text.trim()

/** Asha's voice, as MP3. */
export const textToSpeech = async (text: string) =>
  (await request('/text-to-speech', JSON.stringify({ text }), 'application/json')).arrayBuffer()
