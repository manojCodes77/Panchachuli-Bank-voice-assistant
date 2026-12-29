import DemoNote from './DemoNote'
import { LANGUAGES } from './languages'
import Logo from './Logo'
import Mountains from './Mountains'

interface Props {
  demo: boolean
  hasAccount: boolean
  onOpen: (how: 'talk' | 'type') => void
}

// Invented for this fictional bank. Asha knows the same facts, from backend/app/services/agent.py.
const REASONS = [
  ['₹0', 'minimum balance', 'Keep as much or as little as you like. There is no penalty.'],
  ['₹0', 'for online transfers', 'Send money by UPI, NEFT or IMPS without a fee.'],
  ['Free', 'debit card', 'No joining fee and no yearly fee.'],
  ['0', 'branch visits', 'No forms and no queue. Open the account from your phone.'],
]

const DOCUMENTS = [
  ['Aadhaar number', 'All 12 digits. You do not upload the card.'],
  ['The phone linked to your Aadhaar', 'You receive a 6-digit OTP on it.'],
  ['PAN number', '5 letters, 4 digits and 1 letter, such as ABCDE1234F.'],
  ['A camera', 'For one selfie, which is compared with your Aadhaar photo.'],
]

const STEPS = [
  ['Say hello', 'Talk or type. Asha asks for one thing at a time, and you can ask her questions too.'],
  ['Prove it is you', 'Asha checks your mobile number, Aadhaar and PAN while you chat.'],
  ['Take a selfie', 'The camera opens by itself when it is time.'],
  ['Get your account number', 'Asha asks you one last time, then opens the account.'],
]

const primary =
  'min-h-12 rounded-full bg-buransh px-6 text-lg font-semibold text-white transition-colors hover:bg-[#9d1b32]'
const band = 'px-5 py-16 md:px-10 md:py-24 xl:px-[max(2.5rem,calc((100vw-76rem)/2))]'

export default function Home({ demo, hasAccount, onOpen }: Props) {
  return (
    <>
      {demo && <DemoNote />}
      <div className="relative isolate flex min-h-[54rem] flex-col overflow-hidden bg-linear-to-b from-[#b9dbe0] to-[#fbe0cf] to-60% md:min-h-[min(54rem,100dvh)]">
        <Mountains className="absolute inset-x-0 -bottom-px -z-10 aspect-[9/5] min-h-[46%] w-full xl:aspect-auto xl:h-full" />
        <header className="flex items-center justify-between gap-4 px-5 py-4 md:px-10 xl:px-[max(2.5rem,calc((100vw-76rem)/2))]">
          <Logo />
          <nav className="flex items-center gap-7">
            <a href="#benefits" className="hidden hover:underline md:block">Benefits</a>
            <a href="#documents" className="hidden hover:underline md:block">Documents</a>
            <a href="#steps" className="hidden hover:underline md:block">How it works</a>
            {hasAccount ? (
              <a href="#account" className="rounded-full bg-pine px-5 py-2 font-semibold whitespace-nowrap text-white hover:bg-[#082a32]">
                My account
              </a>
            ) : (
              <button
                onClick={() => onOpen('type')}
                className="min-h-11 rounded-full bg-pine px-5 font-semibold whitespace-nowrap text-white hover:bg-[#082a32] max-sm:hidden"
              >
                Open account
              </button>
            )}
          </nav>
        </header>
        <div className="px-5 pt-8 md:px-10 md:pt-14 xl:px-[max(2.5rem,calc((100vw-76rem)/2))]">
          <p className="text-lg">नमस्ते · வணக்கம் · Welcome to Panchachuli Bank</p>
          <h1 className="mt-2 max-w-[13ch] text-[2.6rem] md:text-6xl">
            Open a savings account by talking
          </h1>
          <p className="mt-4 max-w-[46ch] text-lg">
            Asha, our bank assistant, does it with you in 11 languages. Keep your Aadhaar and PAN
            numbers ready.
          </p>
          <div className="mt-7 flex flex-wrap gap-3">
            <button onClick={() => onOpen('talk')} className={primary}>
              Talk to Asha
            </button>
            <button
              onClick={() => onOpen('type')}
              className="min-h-12 rounded-full bg-white px-6 text-lg font-semibold hover:bg-snow"
            >
              Type instead
            </button>
          </div>
          <ul aria-label="Languages Asha speaks" className="mt-6 flex max-w-[24rem] flex-wrap gap-x-4 gap-y-1">
            {LANGUAGES.map(({ code, name }) => (
              <li key={code} lang={code}>{name}</li>
            ))}
          </ul>
        </div>
      </div>

      <main>
        <section id="benefits" className={`bg-pine text-white ${band}`}>
          <h2 className="max-w-[20ch] text-3xl md:text-5xl">An account that costs nothing to keep</h2>
          <dl className="mt-12 grid gap-x-10 gap-y-10 sm:grid-cols-2 lg:grid-cols-4">
            {REASONS.map(([figure, name, detail]) => (
              <div key={name}>
                <dt>
                  <span className="block font-title text-6xl tracking-wide font-semibold">{figure}</span>
                  <span className="mt-1 block text-xl font-semibold">{name}</span>
                </dt>
                <dd className="mt-2 text-mist">{detail}</dd>
              </div>
            ))}
          </dl>
        </section>

        <section id="documents" className={`grid gap-10 lg:grid-cols-[2fr_3fr] ${band}`}>
          <div>
            <h2 className="text-3xl md:text-5xl">Keep these with you</h2>
            <p className="mt-4 max-w-[40ch] text-lg">
              There is no paper to scan. Asha also asks for your email and your occupation.
            </p>
          </div>
          <ul className="divide-y divide-mist border-y border-mist">
            {DOCUMENTS.map(([name, detail]) => (
              <li key={name} className="flex gap-4 py-5">
                <svg viewBox="0 0 24 24" className="mt-1 size-6 shrink-0 text-buransh" aria-hidden="true">
                  <path d="m4 13 5 5L20 6" fill="none" stroke="currentColor" strokeWidth="3" />
                </svg>
                <div>
                  <p className="text-xl font-semibold">{name}</p>
                  <p>{detail}</p>
                </div>
              </li>
            ))}
          </ul>
        </section>

        <section id="steps" className={`bg-snow ${band}`}>
          <h2 className="text-3xl md:text-5xl">How it works</h2>
          <ol className="mt-10 grid gap-8 sm:grid-cols-2 lg:grid-cols-4">
            {STEPS.map(([name, detail], index) => (
              <li key={name} className="border-t-2 border-pine pt-4">
                <p className="text-xl font-semibold">
                  {index + 1}. {name}
                </p>
                <p className="mt-1">{detail}</p>
              </li>
            ))}
          </ol>
          <button onClick={() => onOpen('talk')} className={`mt-12 ${primary}`}>
            Talk to Asha
          </button>
        </section>
      </main>

      <footer className={`bg-pine text-mist ${band} py-10! md:py-12!`}>
        <p className="max-w-[75ch]">
          Panchachuli Bank is a fictional bank, made for the Sarvam Year-End Hackathon. The benefits
          are invented and no real account is opened. Asha listens, thinks and speaks with Sarvam AI.
          {demo && ' Identity checks use an invented customer.'}
        </p>
      </footer>
    </>
  )
}
