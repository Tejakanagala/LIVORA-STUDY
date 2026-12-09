// Original line-and-fill school building illustration in lavender tones.
export function SchoolIllustration() {
  const tree = (x: number, s = 1) => (
    <g transform={`translate(${x} ${150 - 60 * s}) scale(${s})`}>
      <rect x="-3" y="34" width="6" height="26" fill="#9c8ad8" />
      <circle cx="0" cy="22" r="20" fill="#b9a8ef" />
      <circle cx="-12" cy="32" r="13" fill="#a996e6" />
      <circle cx="12" cy="30" r="14" fill="#c4b6f3" />
    </g>
  );
  return (
    <svg viewBox="0 0 360 170" className="school-illustration" aria-hidden="true" preserveAspectRatio="xMidYMax slice">
      <defs>
        <linearGradient id="sky" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#ece6fd" />
          <stop offset="1" stopColor="#ddd3fa" />
        </linearGradient>
      </defs>
      <rect width="360" height="170" fill="url(#sky)" />
      <g fill="#f6f3ff" opacity="0.9">
        <ellipse cx="60" cy="38" rx="34" ry="11" />
        <ellipse cx="300" cy="30" rx="40" ry="12" />
      </g>
      {/* building */}
      <g stroke="#8f7cd6" strokeWidth="1.5">
        <rect x="70" y="78" width="220" height="72" fill="#cfc3f6" />
        <rect x="140" y="58" width="80" height="92" fill="#d9cffa" />
        <path d="M132 60 L180 28 L228 60 Z" fill="#bfaff2" />
        <circle cx="180" cy="48" r="8" fill="#f6f3ff" />
        <path d="M180 44 V48 L183 50" fill="none" />
        <path d="M180 28 V10" />
        <path d="M180 10 L196 14 L180 19 Z" fill="#9c88e3" />
        <rect x="166" y="112" width="28" height="38" fill="#a996e6" />
      </g>
      <g fill="#f3efff" stroke="#8f7cd6" strokeWidth="1">
        {[82, 104, 236, 258].map((x) => [88, 116].map((y) => <rect key={`${x}-${y}`} x={x} y={y} width="16" height="16" />))}
        {[150, 172, 194].map((x) => <rect key={x} x={x} y="72" width="14" height="22" />)}
      </g>
      <rect x="0" y="148" width="360" height="22" fill="#cbbff4" />
      <path d="M150 150 h60 l10 20 h-80 z" fill="#e4dcfb" />
      {tree(28, 1)}
      {tree(330, 1.05)}
      {tree(58, 0.7)}
      {tree(302, 0.72)}
    </svg>
  );
}
