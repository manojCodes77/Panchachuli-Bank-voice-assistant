import { useState, type FormEvent } from 'react'
import Logo from './Logo'
import Mountains from './Mountains'
import type { Payment } from './payments'

interface Props {
  accountNumber: string | null
  payments: Payment[]
  onPayment: (payment: Payment) => void
  onAsk: (how: 'talk' | 'type') => void
}

const rupees = (amount: number, digits = 2) =>
  new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', minimumFractionDigits: digits }).format(amount)

const spaced = (number: string) => number.replace(/(\d{4})(?=\d)/g, '$1 ')
const total = (payments: Payment[]) => payments.reduce((sum, { amount }) => sum + amount, 0)

export default function Dashboard({ accountNumber, payments, onPayment, onAsk }: Props) {
  const [form, setForm] = useState<'send' | 'add' | null>(null)
  const [done, setDone] = useState('')
  const [hidden, setHidden] = useState(true)
  const balance = total(payments)
  const moneyIn = total(payments.filter(({ amount }) => amount > 0))
  const moneyOut = -total(payments.filter(({ amount }) => amount < 0))

  function pay(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const data = new FormData(event.currentTarget)
    const amount = Number(data.get('amount'))
    const name = String(data.get('name') ?? '').trim()
    if (form === 'send') onPayment({ name, detail: 'Sent by UPI', amount: -amount })
    else onPayment({ name: 'From your other bank', detail: 'Added by UPI', amount })
    setDone(form === 'send' ? `${rupees(amount)} sent to ${name}` : `${rupees(amount)} added`)
    setForm(null)
  }

  const action = (kind: 'send' | 'add', label: string) => (
    <button
      onClick={() => {
        setForm(form === kind ? null : kind)
        setDone('')
      }}
      aria-expanded={form === kind}
      className={`min-h-12 rounded-full px-6 text-lg font-semibold ${
        form === kind ? 'bg-mist text-pine' : 'bg-white text-pine hover:bg-mist'
      }`}
    >
      {label}
    </button>
  )
  const field = 'mt-1 block min-h-12 w-full rounded-xl border border-pine/40 bg-white px-3 text-pine'

  return (
    <div className="min-h-dvh bg-snow">
      <div className="bg-pine text-white">
        <header className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-5 py-3 md:px-8">
          <Logo />
          <a href="#" className="py-2 hover:underline">Home</a>
        </header>
        <div className="mx-auto grid max-w-6xl items-center gap-10 px-5 pt-8 pb-14 md:grid-cols-[1fr_auto] md:px-8 md:pt-12 md:pb-20">
          <div className="min-w-0">
            <h1 className="text-2xl md:text-3xl">Welcome to your savings account</h1>
            <p className="mt-6 text-mist">Balance</p>
            <p className="font-title text-5xl font-semibold tracking-wide tabular-nums md:text-6xl lg:text-7xl">{rupees(balance)}</p>
            {accountNumber && (
              <p className="mt-3 flex flex-wrap items-center gap-x-3 tabular-nums">
                Account {hidden ? `•••• •••• ${accountNumber.slice(-4)}` : spaced(accountNumber)}
                <button onClick={() => setHidden(!hidden)} className="min-h-11 underline">
                  {hidden ? 'Show' : 'Hide'}
                </button>
              </p>
            )}
            <div className="mt-5 flex flex-wrap gap-3">
              {action('send', 'Send money')}
              {action('add', 'Add money')}
            </div>
          </div>
          <DebitCard accountNumber={accountNumber} />
        </div>
      </div>

      <main className="mx-auto grid max-w-6xl gap-10 px-5 py-10 md:px-8 lg:grid-cols-[3fr_2fr]">
        <section className="min-w-0">
          {form && (
            <form onSubmit={pay} className="mb-8 grid items-end gap-4 rounded-2xl bg-mist p-5 sm:grid-cols-[1fr_1fr_auto]">
              {form === 'send' && (
                <label>
                  Send to
                  <input name="name" required autoFocus maxLength={40} pattern=".*\S.*" placeholder="Name or UPI ID" className={field} />
                </label>
              )}
              <label className={form === 'add' ? 'sm:col-span-2' : ''}>
                Amount in rupees
                <input
                  key={form}
                  name="amount"
                  type="number"
                  required
                  autoFocus={form === 'add'}
                  min="1"
                  max={form === 'send' ? balance : 100000}
                  step="0.01"
                  className={field}
                />
              </label>
              <button className="min-h-12 rounded-full bg-buransh px-6 font-semibold text-white">
                {form === 'send' ? 'Send' : 'Add'}
              </button>
            </form>
          )}
          <p role="status" className={done ? 'mb-6 rounded-2xl bg-mist px-5 py-3 font-semibold' : 'sr-only'}>
            {done}
          </p>
          <h2 className="text-2xl md:text-3xl">Today</h2>
          <ul className="mt-4 divide-y divide-mist border-y border-mist">
            {payments.map(({ name, detail, amount }, index) => (
              <li key={payments.length - index} className="flex items-center justify-between gap-4 py-4">
                <div className="min-w-0">
                  <p className="font-semibold wrap-anywhere">{name}</p>
                  <p className="text-pine/80">{detail}</p>
                </div>
                <p className="font-semibold whitespace-nowrap tabular-nums">
                  {amount > 0 && '+'}
                  {rupees(amount)}
                </p>
              </li>
            ))}
          </ul>
          <p className="mt-4 text-[15px] text-pine/80">
            This is a demo. The balance and payments are invented, and no real money moves.
          </p>
        </section>

        <aside className="space-y-10">
          <section>
            <h2 className="text-2xl md:text-3xl">Money in and out</h2>
            {[
              ['In', moneyIn, 'bg-pine'],
              ['Out', moneyOut, 'bg-buransh'],
            ].map(([label, amount, color]) => (
              <div key={label} className="mt-4">
                <p className="flex justify-between">
                  {label} <span className="font-semibold tabular-nums">{rupees(Number(amount))}</span>
                </p>
                <div className="mt-1 h-3 overflow-hidden rounded-full bg-mist">
                  <div
                    className={`h-full rounded-full transition-[width] duration-500 ${color}`}
                    style={{ width: `${(100 * Number(amount)) / Math.max(moneyIn, moneyOut)}%` }}
                  />
                </div>
              </div>
            ))}
          </section>
          <section className="rounded-2xl bg-mist p-6">
            <h2 className="text-2xl">Have a question?</h2>
            <p className="mt-2">Ask Asha about your account, cards or staying safe from fraud.</p>
            <div className="mt-4 flex flex-wrap gap-3">
              <button onClick={() => onAsk('talk')} className="min-h-11 rounded-full bg-buransh px-5 font-semibold text-white">
                Talk to Asha
              </button>
              <button onClick={() => onAsk('type')} className="min-h-11 rounded-full bg-white px-5 font-semibold">
                Type instead
              </button>
            </div>
          </section>
        </aside>
      </main>
    </div>
  )
}

function DebitCard({ accountNumber }: { accountNumber: string | null }) {
  return (
    <div className="relative isolate aspect-[1.586] w-full max-w-96 animate-appear overflow-hidden rounded-2xl ring-2 ring-white/50 bg-linear-to-b from-[#b9dbe0] to-[#fbe0cf] to-60% p-5 text-pine md:w-96">
      <Mountains className="absolute inset-x-0 -bottom-px -z-10 h-[75%] w-full" />
      <div className="flex justify-between">
        <p className="font-title text-lg font-semibold">Panchachuli Bank</p>
        <p>Debit</p>
      </div>
      <svg viewBox="0 0 44 32" className="mt-4 w-11" aria-hidden="true">
        <rect width="44" height="32" rx="6" fill="#e3c48f" />
        <path d="M0 11h14v10H0m44-10H30v10h14M14 0v32M30 0v32" fill="none" stroke="#8d6f3b" />
      </svg>
      <p className="mt-3 text-lg font-semibold tabular-nums">
        •••• •••• •••• {accountNumber?.slice(-4) ?? '••••'}
      </p>
    </div>
  )
}
