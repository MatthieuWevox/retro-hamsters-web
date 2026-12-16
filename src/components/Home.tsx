import { Mat } from './Mat'
import { Icon } from './Icons'
import { Options } from './Options'
import { useState, type FormEvent } from 'react'
import type { Admission, Offer } from '../../shared/contract'
import { create, join, spectate } from '../net/http'
import { Digits, Modal } from './common'

const titles = { create: 'Créer une partie', join: 'Rejoindre', watch: 'Spectateur', options: 'Options' }
type Mode = keyof typeof titles
export function Home({ login, notice }: { login: (result: Admission) => void; notice?: string }) {
  const [mode, setMode] = useState<Mode>()
  const [name, setName] = useState('')
  const [id, setId] = useState('')
  const [password, setPassword] = useState('')
  const [offer, setOffer] = useState<Offer>()
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const [welcome, setWelcome] = useState(notice)
  function show(next?: Mode) {
    setError('')
    setWelcome(undefined)
    setOffer(undefined)
    setMode(next)
    setPassword('')
  }
  async function submit(e: FormEvent) {
    e.preventDefault()
    if (busy) return
    setBusy(true)
    setError('')
    try {
      const result =
        mode === 'create'
          ? await create(name.trim())
          : mode === 'watch'
            ? await spectate(id, password ? { password } : {})
            : await join(id, {
                name: name.trim(),
                password,
                ...(offer ? { confirmSeat: offer.seat, instanceId: offer.instanceId } : {}),
              })
      if ('confirm' in result) setOffer(result)
      else login(result)
    } catch (err) {
      setError((err as Error).message)
      setOffer(undefined)
    } finally {
      setBusy(false)
    }
  }
  return (
    <main className="home">
      <div className="poster">
        <h1 className="sr">Retro Hamsters</h1>
        <Mat />
        <span className="light terminal" />
        <span className="light lamp" />
        <span className="glint g1" />
        <span className="glint g2" />
        <span className="glint g3" />
        <span className="glint g4" />
        <span className="cursor" />
        <nav
          className="menu"
          aria-label="Menu principal"
          onKeyDown={(e) => {
            if (!['ArrowUp', 'ArrowDown'].includes(e.key)) return
            e.preventDefault()
            const buttons = Array.from(e.currentTarget.querySelectorAll('button'))
            const i = buttons.indexOf(document.activeElement as HTMLButtonElement)
            buttons[(i + (e.key === 'ArrowDown' ? 1 : buttons.length - 1)) % buttons.length].focus()
          }}
        >
          {(Object.keys(titles) as Mode[]).map((key) => (
            <button key={key} onClick={() => show(key)} aria-label={titles[key]}>
              <Icon name="play" />
              {key === 'create' ? 'Créer' : titles[key]}
            </button>
          ))}
        </nav>
        <p className="slogan">Different hardware. Same chaos.</p>
      </div>
      {welcome && (
        <button className="notice" role="alert" onClick={() => setWelcome(undefined)}>
          {welcome} ×
        </button>
      )}
      {mode && (
        <Modal title={titles[mode]} close={() => !busy && show()}>
          {mode === 'options' ? (
            <Options />
          ) : (
            <form onSubmit={submit}>
              {offer ? (
                <p className="offer">
                  Tu reprendras la place de <strong>{offer.name}</strong> · équipe {offer.seat}
                </p>
              ) : (
                <>
                  {mode !== 'watch' && (
                    <label className="field">
                      Ton pseudo
                      <input
                        maxLength={32}
                        required
                        autoComplete="nickname"
                        value={name}
                        onChange={(e) =>
                          setName([...e.target.value.normalize('NFC')].slice(0, 16).join(''))
                        }
                        placeholder="Pseudo"
                      />
                    </label>
                  )}
                  {mode !== 'create' && (
                    <>
                      <Digits id label="ID de partie" value={id} change={setId} />
                      <Digits
                        hidden
                        optional={mode === 'watch'}
                        label={mode === 'watch' ? 'Code si accès privé' : 'Code de la partie'}
                        value={password}
                        change={setPassword}
                      />
                    </>
                  )}
                </>
              )}
              {error && (
                <p role="alert" className="warning">
                  {error}
                </p>
              )}
              <button className="primary wide" disabled={busy}>
                <Icon name={mode === 'watch' ? 'eye' : 'play'} />
                {busy
                  ? 'Connexion…'
                  : offer
                    ? 'Confirmer la reprise'
                    : mode === 'watch'
                      ? 'Regarder'
                      : titles[mode]}
              </button>
            </form>
          )}
        </Modal>
      )}
    </main>
  )
}
