// Le tapis recouvre les libellés de la maquette. Les quatre choix restent de vrais boutons HTML.
export function Mat() {
  return (
    <svg className="mat" viewBox="0 0 1672 941" aria-hidden="true">
      <defs>
        <linearGradient id="tissu" x2="0.35" y2="1">
          <stop stopColor="#45234b" />
          <stop offset=".45" stopColor="#301a46" />
          <stop offset="1" stopColor="#251543" />
        </linearGradient>
        <pattern id="points" width="7" height="7" patternUnits="userSpaceOnUse">
          <path d="M1 1h2v2H1zM4 5h1v1H4z" fill="#ffb5ab" opacity=".045" />
          <path d="M2 5h2v2H2zM5 0h2v1H5z" fill="#1e0a37" opacity=".2" />
        </pattern>
        <path
          id="bord"
          d="M596 577H1075L1091 589L1178 869L1178 889L1160 904H513L489 898L482 877L584 589Z"
        />
      </defs>
      <use href="#bord" fill="url(#tissu)" stroke="#211034" strokeWidth="9" strokeLinejoin="round" />
      <use href="#bord" fill="url(#points)" stroke="#712368" strokeWidth="4" strokeLinejoin="round" />
      <path
        d="M606 585H1069L1081 600L1168 870L1165 887L1153 894H519L496 890L493 878L592 599Z"
        fill="none"
        stroke="#ad3683"
        strokeWidth="4"
        strokeDasharray="12 9"
        opacity=".8"
      />
      <path
        d="M635 510H1035V515H1047V524H1052V580H617V524H623V515H635Z"
        fill="#341942"
        stroke="#2a1339"
        strokeWidth="5"
      />
    </svg>
  )
}
