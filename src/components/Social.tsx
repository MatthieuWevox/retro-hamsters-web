import { useEffect, useRef, useState } from 'react'
import type { Emote, Social, State } from '../../shared/contract'
import type { Link, LinkView } from '../net/link'
import { Icon } from './Icons'
import { sound } from '../sound'

const reactions: Record<Emote, string> = {
  hello: 'Salut !',
  wow: 'Waouh !',
  gg: 'Bien joué !',
  oops: 'Oups…',
}

export function Chat({ link, live }: { link: Link; live: boolean }) {
  const [open, toggle] = useState(false)
  const [text, setText] = useState('')
  const input = useRef<HTMLInputElement>(null)
  useEffect(() => {
    if (open) input.current?.focus()
  }, [open])
  async function send(content: Social) {
    if (live && (await link.social(content))) {
      setText('')
      toggle(false)
    }
  }
  return (
    <div
      className="chat"
      onKeyDown={(e) => {
        if (e.key === 'Escape') toggle(false)
      }}
    >
      <button
        className="square"
        aria-expanded={open}
        aria-label="Message"
        disabled={!live}
        title={live ? 'Message' : 'Messages suspendus pendant la reconnexion'}
        onClick={() => toggle(!open)}
      >
        <Icon name="chat" />
      </button>
      {open && live && (
        <form
          className="chat-panel panel"
          onSubmit={(e) => {
            e.preventDefault()
            if (text.trim()) void send({ kind: 'chat', message: text.trim() })
          }}
        >
          <div className="emotes">
            {(Object.keys(reactions) as Emote[]).map((emote) => (
              <button type="button" key={emote} onClick={() => send({ kind: 'emote', emote })}>
                {reactions[emote]}
              </button>
            ))}
          </div>
          <div className="row">
            <input
              ref={input}
              value={text}
              placeholder="Un message…"
              maxLength={120}
              aria-label="Ton message"
              onChange={(e) => setText(e.target.value)}
            />
            <button className="square" aria-label="Envoyer" disabled={!text.trim()}>
              <Icon name="arrow" />
            </button>
          </div>
        </form>
      )}
    </div>
  )
}
export function Message({ state, message }: { state: State; message: LinkView['message'] }) {
  useEffect(() => {
    if (message) sound('emote')
  }, [message])
  if (!message) return null
  const p = state.players.find((p) => p.seat === message.seat)
  if (!p) return null
  return (
    <div role="status" className="bubble">
      <strong>{p.name}</strong>{' '}
      {message.content.kind === 'chat' ? message.content.message : reactions[message.content.emote]}
    </div>
  )
}
