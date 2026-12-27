import { useEffect, useState } from 'react'
import Mountains from './Mountains'

interface Props {
  reply: string
  number: string | null
  speaking: boolean
  onDone: () => void
}

const SHOW_FOR = 7000 // milliseconds
const PETALS = Array.from({ length: 28 }, (_, i) => ({
  left: `${(i * 37) % 100}%`,
  width: 10 + (i % 4) * 4,
  height: 8 + (i % 3) * 3,
  background: ['#bf2540', '#d9495f', '#f3b9a2', '#fff'][i % 4],
  animationDelay: `${1.4 + ((i * 53) % 40) / 10}s`,
}))

/** The account is open: the peaks rise, the sun comes up and buransh petals fall. */
export default function Celebration({ reply, number, speaking, onDone }: Props) {
  const [seen, setSeen] = useState(false)

  useEffect(() => {
    const timer = setTimeout(() => setSeen(true), SHOW_FOR)
    return () => clearTimeout(timer)
  }, [])

  // Never cut Asha off in the middle of a sentence.
  useEffect(() => {
    if (seen && !speaking) onDone()
  }, [seen, speaking, onDone])

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="opened"
      className="fixed inset-0 z-10 isolate overflow-x-hidden overflow-y-auto bg-linear-to-b from-[#b9dbe0] to-[#fbe0cf] to-60%"
    >
      <Mountains rising className="fixed inset-x-0 -bottom-px -z-10 aspect-[9/5] min-h-[46%] w-full xl:aspect-auto xl:h-full" />
      <div className="pointer-events-none fixed inset-0 overflow-hidden" aria-hidden="true">
        {PETALS.map((petal, index) => (
          <span key={index} className="absolute top-0 animate-petal rounded-[80%_10%] opacity-0" style={petal} />
        ))}
      </div>
      <div className="relative flex flex-col items-center px-5 pt-[7vh] pb-8 text-center lg:max-w-2xl lg:items-start lg:pt-[12vh] lg:pl-10 lg:text-left xl:max-w-none xl:pl-[max(2.5rem,calc((100vw-76rem)/2))]">
        <svg viewBox="0 0 64 64" className="size-18 animate-appear" style={{ animationDelay: '1.1s' }} aria-hidden="true">
          <circle cx="32" cy="32" r="32" fill="#bf2540" />
          <path
            d="m18 33 10 10 19-21"
            pathLength="1"
            strokeDasharray="1"
            className="animate-draw"
            fill="none"
            stroke="#fff"
            strokeWidth="6"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
        <h1 id="opened" className="mt-4 animate-appear text-[2.6rem] md:text-6xl lg:max-w-[10ch]" style={{ animationDelay: '1.4s' }}>
          Your account is open
        </h1>
        {number && (
          <p className="mt-4 font-title text-2xl font-semibold tabular-nums md:text-4xl" aria-label={`Account number ${number}`}>
            {[...number].map((digit, index) => (
              <span
                key={index}
                className={`inline-block animate-appear ${index % 4 === 3 ? 'mr-3 last:mr-0' : ''}`}
                style={{ animationDelay: `${2 + index * 0.08}s` }}
              >
                {digit}
              </span>
            ))}
          </p>
        )}
        <p className="mt-4 max-w-[52ch] lg:max-w-[42ch] animate-appear" style={{ animationDelay: '3s' }}>{reply}</p>
        <button
          autoFocus
          onClick={onDone}
          className="mt-6 min-h-12 animate-appear rounded-full bg-pine px-6 text-lg font-semibold text-white hover:bg-[#082a32]"
          style={{ animationDelay: '3s' }}
        >
          Go to my account
        </button>
      </div>
    </div>
  )
}
