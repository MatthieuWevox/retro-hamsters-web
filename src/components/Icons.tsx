import type { Player } from '../../shared/contract'

const icons = {
  jump: 'M1 14h2v2H1zM1 10h2v2H1zM2 6h2v2H2zM4 4h2v2H4zM6 2h3v2H6zM9 3h2v1h2V2h2v7H8V7h2V6h1V5H9z',
  clock: 'M6 0h4v2H6z M3 3h10v2h2v8h-2v2H3v-2H1V5h2z M4 5v1H3v6h1v1h8v-1h1V6h-1V5z M7 6h2v4H7z',
  eye: 'M4 3h8v2h2v2h2v3h-2v2h-2v1H4v-1H2v-2H0V7h2V5h2z M5 5v1H3v1H2v3h2v1h8v-1h2V7h-1V6h-2V5z M6 6h4v4H6z',
  heart: 'M2 2h4v1h1v1h2V3h1V2h4v2h2v5h-2v2h-2v2h-2v2H6v-2H4v-2H2V9H0V4h2z',
  crown: 'M0 3h2v2h2v2h1V5h1V3h1V1h2v2h1v2h1v2h1V5h2V3h2v6h-1v3H1V9H0zM1 13h14v2H1z',
  ready: 'M0 8h2V6h1v1h2v2h2V7h2V5h2V3h2V1h1v1h2v2h-1v2h-2v2h-2v2H9v2H7v2H5v-1H3v-2H1v-1H0z',
  map: 'M0 3h3V2h2V1h2v1h2v1h2V2h2V1h3v12h-2v1h-2v1H9v-1H7v-1H5v1H3v1H0z M2 5v7h1v-1h2V4H4v1z M7 4v7h2v1h1V5H9V4z M12 5v7h1v-1h1V4h-1v1z',
  focus: 'M0 0h6v2H2v4H0zM10 0h6v6h-2V2h-4zM0 10h2v4h4v2H0zM14 10h2v6h-6v-2h4zM6 6h4v4H6z',
  sound:
    'M0 6h3V4h2V2h2V1h1v14H7v-1H5v-2H3v-2H0zM10 5h1v1h1v4h-1v1h-1zM12 2h2v2h1v2h1v4h-1v2h-1v2h-2v-2h1v-2h1V6h-1V4h-1z',
  mute: 'M0 6h3V4h2V2h2V1h1v14H7v-1H5v-2H3v-2H0zM10 5h2v2h2V5h2v2h-2v2h2v2h-2V9h-2v2h-2V9h2V7h-2z',
  exit: 'M2 1h8v3H8V3H4v10h4v-1h2v3H2zM11 4h1v1h1v1h1v1h2v2h-2v1h-1v1h-1v1h-1V9H6V7h5z',
  help: 'M4 1h8v2h2v5h-2v1h-2v2H6V8h2V7h3V4H5v2H2V3h2zM6 13h4v3H6z',
  wind: 'M7 1h4v1h1v4h-1v1H0V5h10V3H7zM0 8h14V6h-1V4h2v1h1v4h-1v1H0zM3 11h7v1h1v3h-1v1H7v-2h2v-1H3z',
  arrow: 'M9 1h2v2h2v2h2v2h1v2h-1v2h-2v2h-2v2H9v-4H0V5h9z',
  skip: 'M1 2h2v1h2v1h2v1h2v1h2v1h1v2h-1v1H9v1H7v1H5v1H3v1H1zM13 2h3v12h-3z',
  target:
    'M7 0h2v2h3v2h2v3h2v2h-2v3h-2v2H9v2H7v-2H4v-2H2V9H0V7h2V4h2V2h3zM5 4v1H4v6h1v1h6v-1h1V5h-1V4zM6 6h4v4H6z',
  chat: 'M2 1h12v1h2v9h-2v1H7v1H5v1H3v1H2v-3H0V2h2z M3 5v3h2V5zM7 5v3h2V5zM11 5v3h2V5z',
  fullscreen: 'M0 0h6v2H2v4H0zM10 0h6v6h-2V2h-4zM0 10h2v4h4v2H0zM14 10h2v6h-6v-2h4z',
  plus: 'M7 2h2v5h5v2H9v5H7V9H2V7h5z',
  play: 'M3 1h2v1h2v2h3v1h2v2h2v2h-2v2h-2v1H7v2H5v1H3z',
  pause: 'M3 2h4v12H3zM9 2h4v12H9z',
  trophy:
    'M3 1h10v2h3v5h-2v1h-3v1H9v2h2v1h2v2H3v-2h2v-1h2v-2H5V9H2V8H0V3h3z M2 5v2h2V5zM12 5v2h2V5zM5 3v3h1V3z',
  link: 'M7 0h8v1h1v8h-2v2h-3V9h2V7h1V2H9v1H7v2H5V2h2zM2 5h3v2H3v2H2v5h5v-1h2v-2h2v3H9v2H1v-1H0V7h2zM5 8h2V6h2V4h3v3h-2v2H8v2H6v1H4V9h1z',
  shield:
    'M7 1h2v1h3v1h3v7h-1v2h-2v1h-2v1H9v1H7v-1H6v-1H4v-1H2v-2H1V3h3V2h3z M7 4v1H4v4h1v2h2v1h2v-1h2V9h1V5H9V4z',
  edit: 'M12 0h1v1h2v2h1v1h-1v1h-1v1h-1V5h-2V3H9V2h1V1h2z M7 4h2v1h1v1h1v1h1v2h-2v2H8v2H6v2H1v-5h2V8h2V6h2z',
  gear: 'M6 0h4v2h2V1h2v1h1v2h-1v2h2v4h-2v2h1v2h-1v1h-2v-1h-2v2H6v-2H4v1H2v-1H1v-2h1v-2H0V6h2V4H1V2h1V1h2v1h2z M6 5v1H5v4h1v1h4v-1h1V6h-1V5z',
}
export function Icon({ name, reverse = false }: { name: keyof typeof icons; reverse?: boolean }) {
  return (
    <svg
      viewBox="0 0 16 16"
      aria-hidden="true"
      focusable="false"
      className={'icon icon-' + name + (reverse ? ' reversed' : '')}
      shapeRendering="crispEdges"
    >
      <path d={icons[name]} fill="currentColor" fillRule="evenodd" />
    </svg>
  )
}

export function Item({ weapon }: { weapon: keyof Player['inventory'] }) {
  return (
    <svg aria-hidden className="item-art" viewBox="0 0 28 24" shapeRendering="crispEdges">
      {weapon === 'rocket' ? (
        <g>
          <path
            fill="#130f2e"
            d="M17 1h9v9h-2v3h-3v6h-3v2h-3v2h-3v-5H9v-2H5v-3H1v-3h2V8h3V6h5V5h3V3h3z"
          />
          <path fill="#ff4562" d="M6 8h7l-4 4H4v-2h2zM17 13h2v5h-2v1h-3v-3zM18 3h6v6h-2v2l-6-6h2z" />
          <path fill="#b0a7e8" d="M16 5l6 6-7 6-6-6z" />
          <path fill="#fffcf5" d="M16 5l3 3-7 6-3-3zM19 4h4v1h-4z" />
          <path fill="#ffe064" d="M6 15h3v3h2v2H7v2H3v-3h2v-2h1z" />
          <path fill="#43296f" d="M15 8h4v4h-4z" />
          <path fill="#56f4f1" d="M15 8h3v3h-3z" />
        </g>
      ) : weapon === 'grenade' ? (
        <g>
          <path fill="#130f2e" d="M11 1h9v2h4v2h2v6h-2v2h-4v6h-2v2h-3v2H7v-2H4v-3H2v-8h2V8h2V6h4V3h1z" />
          <path fill="#b4a1ea" d="M13 3h7v2h4v6h-2V7h-5V5h-4z" />
          <path fill="#fff3cd" d="M12 4h3v2h-3zM20 5h3v2h-3z" />
          <path fill="#368466" d="M7 8h9v2h2v8h-2v2h-2v1H8v-2H6v-2H4v-6h2V9h1z" />
          <path fill="#9be75a" d="M7 8h4v3H7zM13 8h2v3h-2zM5 13h3v3H5zM10 13h4v3h-4zM8 18h4v2H8z" />
          <path fill="#fff8b6" d="M7 8h3v2H7zM5 13h2v2H5z" />
          <path fill="#ffb632" d="M12 6h5v2h-5z" />
        </g>
      ) : (
        <g>
          <path fill="#160d2b" d="M3 5h3V3h14v2h6v8H14v4h-4v5H2v-4h1v-4h1v-2H2V6h1z" />
          <path fill="#9068db" d="M4 6h15v5H9v5H7v4H4v-3h1v-4h1v-3H4z" />
          <path fill="#ffeecd" d="M6 5h12v2H6zM20 6h4v2h-4z" />
          <path fill="#6ffff0" d="M19 6h2v5h-2zM6 8h9v2H6z" />
          <path fill="#ff954a" d="M22 6h2v5h-2zM10 12h2v3h-2z" />
          <path fill="#564086" d="M5 15h3v3H5z" />
        </g>
      )}
    </svg>
  )
}
