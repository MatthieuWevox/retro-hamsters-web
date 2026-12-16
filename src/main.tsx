import { useState, useSyncExternalStore } from 'react'
import { createRoot } from 'react-dom/client'
import '@fontsource/pixelify-sans/latin-700.css'
import '@fontsource/ibm-plex-mono/latin-600.css'
import { Home } from './components/Home'
import { Lobby } from './components/Lobby'
import { Play } from './components/Play'
import { Modal } from './components/common'
import { recall } from './net/http'
import { Link } from './net/link'
import type { Admission } from '../shared/contract'
import './styles.css'
import './lobby.css'
import './home.css'
import './game.css'

function Session({ link }: { link: Link }) {
  const view = useSyncExternalStore(link.subscribe, link.get)
  const [quit, setQuit] = useState(false)
  const { state } = view
  const leave = () => setQuit(true)
  return (
    <>
      {!state ? (
        <main className="loading">
          Connexion… <button onClick={() => link.stop()}>Accueil</button>
        </main>
      ) : state.phase === 'lobby' ? (
        <Lobby {...{ link, state, view, leave }} />
      ) : (
        <Play {...{ link, state, view, leave }} />
      )}
      <div className="alerts">
        {view.notice && !view.offline && (
          <p role="alert" className="notice">
            {view.notice}
          </p>
        )}
        {view.stream !== 'live' && !view.offline && (
          <span role="status" className="stream">
            {view.stream === 'lost' ? 'Flux interrompu · suivi par HTTP' : 'Connexion au flux…'}
          </span>
        )}
        {view.offline && (
          <p role="alert" className="notice">
            Serveur injoignable · reconnexion…
          </p>
        )}
      </div>
      {quit && (
        <Modal title="Quitter la partie ?" close={() => setQuit(false)}>
          {view.session.role === 'player' && state?.phase !== 'lobby' && (
            <p>Un autre joueur pourra reprendre ta place.</p>
          )}
          <div className="row">
            <button onClick={() => setQuit(false)}>Rester</button>
            <button className="primary" onClick={link.leave}>
              Confirmer le départ
            </button>
          </div>
        </Modal>
      )}
    </>
  )
}
function App() {
  const [notice, setNotice] = useState<string>()
  function connect(session: Admission, restore = false) {
    const link = new Link(session, (message) => {
      setNotice(message)
      setLink(null)
    })
    link.start(restore)
    return link
  }
  const [link, setLink] = useState<Link | null>(() => {
    const saved = recall()
    return saved ? connect(saved, true) : null
  })
  return link ? (
    <Session link={link} />
  ) : (
    <Home login={(session) => setLink(connect(session))} notice={notice} />
  )
}
createRoot(document.getElementById('root')!).render(<App />)
