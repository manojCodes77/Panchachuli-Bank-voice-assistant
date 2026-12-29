import { useEffect, useState } from 'react'
import { isDemo } from './api'
import Chat from './Chat'
import Dashboard from './Dashboard'
import Home from './Home'
import { SAMPLE_PAYMENTS } from './payments'

const CHAT = '#asha'
const ACCOUNT = '#account'
const SAVED = 'account'

/** Three pages: home, the chat with Asha at #asha, and the customer's account at #account. */
export default function App() {
  const [page, setPage] = useState(location.hash)
  // How the customer chose to start. The chat stays loaded after that, so going back loses nothing.
  const [start, setStart] = useState<'talk' | 'type' | null>(page === CHAT ? 'type' : null)
  // The account number, or '' if Asha did not say it. Kept in this tab, so that a reload is safe.
  const [account, setAccount] = useState(() => sessionStorage.getItem(SAVED))
  const [payments, setPayments] = useState(SAMPLE_PAYMENTS)
  const [demo, setDemo] = useState(false)
  const inChat = page === CHAT
  const inAccount = page === ACCOUNT && account !== null

  useEffect(() => {
    const change = () => {
      setPage(location.hash)
      if (location.hash === CHAT) setStart((chosen) => chosen ?? 'type')
      if (location.hash === ACCOUNT) {
        scrollTo(0, 0)
        // The browser's Back button must not switch the microphone on again.
        setStart((chosen) => chosen && 'type')
      }
    }
    addEventListener('hashchange', change)
    return () => removeEventListener('hashchange', change)
  }, [])

  useEffect(() => {
    isDemo().then(setDemo, () => {})
  }, [])

  function open(how: 'talk' | 'type') {
    setStart(how)
    location.hash = CHAT
  }

  function saveAccount(number: string | null) {
    sessionStorage.setItem(SAVED, number ?? '')
    setAccount(number ?? '')
  }

  return (
    <>
      {inAccount && (
        <Dashboard
          accountNumber={account || null}
          payments={payments}
          onPayment={(payment) => setPayments((shown) => [payment, ...shown])}
          onAsk={open}
        />
      )}
      {!inChat && !inAccount && <Home demo={demo} hasAccount={account !== null} onOpen={open} />}
      {start && (
        <Chat
          demo={demo}
          visible={inChat}
          startTalking={start === 'talk'}
          hasAccount={account !== null}
          onOpened={saveAccount}
        />
      )}
    </>
  )
}
