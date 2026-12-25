import { useEffect, useState } from 'react'

interface Step {
  id: string
  title: string
}

const API_URL = import.meta.env.VITE_API_URL ?? 'http://localhost:8000'

const App = () => {
  const [steps, setSteps] = useState<Step[] | null>(null)
  const [failed, setFailed] = useState(false)

  useEffect(() => {
    const controller = new AbortController()

    async function loadSteps() {
      try {
        const response = await fetch(`${API_URL}/api/steps`, { signal: controller.signal })
        if (!response.ok) throw new Error(`Request failed with status ${response.status}`)
        setSteps((await response.json()) as Step[])
      } catch {
        if (!controller.signal.aborted) setFailed(true)
      }
    }

    void loadSteps()
    return () => controller.abort()
  }, [])

  return (
    <main className="mx-auto min-h-dvh max-w-2xl px-4 py-10 text-slate-800">
      <h1 className="text-3xl font-bold text-teal-900">Panchachuli Bank</h1>
      <p className="mt-2 text-lg text-slate-600">
        Open a savings account by talking in Hindi, English or Gujarati.
      </p>

      <h2 className="mt-10 text-xl font-semibold">The seven steps</h2>
      {failed && (
        <p role="alert" className="mt-3 text-red-800">
          The bank server did not answer. Start the backend, then reload this page.
        </p>
      )}
      {!failed && !steps && <p className="mt-3 text-slate-600">Loading the steps</p>}
      {steps && (
        <ol className="mt-3 list-decimal space-y-2 pl-6">
          {steps.map((step) => (
            <li key={step.id}>{step.title}</li>
          ))}
        </ol>
      )}

      <p className="mt-10 text-sm text-slate-600">
        This is a starting point. The voice assistant is being built.
      </p>
    </main>
  )
}

export default App
