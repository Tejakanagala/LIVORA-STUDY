// Original illustrated banner for the sample Annual Science Fair.
export function ScienceFairBanner() {
  return (
    <svg viewBox="0 0 340 110" className="event-banner" preserveAspectRatio="xMidYMid slice" role="img" aria-label="Annual Science Fair banner hung in front of the school">
      <rect width="340" height="110" fill="#e9e3fb" />
      {/* building behind */}
      <g fill="#d6ccf6" stroke="#b9abeb">
        <rect x="0" y="30" width="340" height="80" />
        {[18, 60, 102, 238, 280, 318].map((x) => <rect key={x} x={x} y="46" width="20" height="26" fill="#f1edfd" />)}
      </g>
      <g fill="#a3d39c">
        <circle cx="14" cy="96" r="16" />
        <circle cx="330" cy="94" r="18" />
      </g>
      {/* poles */}
      <rect x="22" y="10" width="4" height="96" fill="#8c7bd0" />
      <rect x="314" y="10" width="4" height="96" fill="#8c7bd0" />
      {/* cloth */}
      <path d="M26 16 H314 V78 Q170 86 26 78 Z" fill="#fbf6e6" stroke="#cdbf8f" />
      <text x="170" y="43" textAnchor="middle" fontFamily="Georgia, serif" fontWeight="700" fontSize="19" fill="#26315e">ANNUAL</text>
      <text x="170" y="66" textAnchor="middle" fontFamily="Georgia, serif" fontWeight="700" fontSize="19" fill="#26315e">SCIENCE FAIR</text>
      {/* flask */}
      <g transform="translate(66 28)" stroke="#6a58c4" strokeWidth="2" fill="none" strokeLinejoin="round">
        <path d="M8 0 h8 M10 0 v12 L2 32 h20 L14 12 V0" />
        <path d="M5 25 h14 L22 32 H2 Z" fill="#c7b8f5" stroke="none" />
      </g>
      {/* atom */}
      <g transform="translate(262 46)" stroke="#6a58c4" strokeWidth="1.8" fill="none">
        <ellipse rx="16" ry="6" />
        <ellipse rx="16" ry="6" transform="rotate(60)" />
        <ellipse rx="16" ry="6" transform="rotate(-60)" />
        <circle r="2.5" fill="#6a58c4" />
      </g>
      {/* laurels */}
      <g fill="#6d9b5a">
        {[0, 1, 2].map((i) => <ellipse key={`l${i}`} cx={44} cy={34 + i * 12} rx="5" ry="2.6" transform={`rotate(-35 44 ${34 + i * 12})`} />)}
        {[0, 1, 2].map((i) => <ellipse key={`r${i}`} cx={296} cy={34 + i * 12} rx="5" ry="2.6" transform={`rotate(35 296 ${34 + i * 12})`} />)}
      </g>
    </svg>
  );
}
