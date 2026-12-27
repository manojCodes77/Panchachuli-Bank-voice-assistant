// Top of each peak and half of its width, from back to front.
const PEAKS = [
  [980, 150, 310],
  [780, 330, 250],
  [1190, 290, 250],
  [620, 480, 190],
  [1350, 440, 190],
]

/** The five peaks at sunrise, with light from the right. With `rising`, they come up one by one. */
export default function Mountains({ className, rising = false }: { className: string; rising?: boolean }) {
  return (
    <svg
      viewBox="0 0 1440 800"
      preserveAspectRatio="xMaxYMax slice"
      className={className}
      aria-hidden="true"
    >
      <defs>
        <linearGradient id="snow" x1="0" y1="150" x2="0" y2="760" gradientUnits="userSpaceOnUse">
          <stop offset="0" stopColor="#fff" />
          <stop offset="1" stopColor="#f0a88d" />
        </linearGradient>
        <linearGradient id="shade" x1="0" y1="150" x2="0" y2="760" gradientUnits="userSpaceOnUse">
          <stop offset="0" stopColor="#6f93a5" />
          <stop offset="1" stopColor="#a9b3bb" />
        </linearGradient>
      </defs>
      <circle cx="1335" cy="200" r="50" fill="#fff6e6" className={rising ? 'animate-sunrise' : ''} />
      <path fill="#dcc3c2" d="m0 640 130-60 110 40 150-90 130 70 160-110 170 80 200-120 180 90 210-70v330H0Z" />
      {PEAKS.map(([x, y, half], index) => {
        const drop = 760 - y
        return (
          <g
            key={x}
            className={rising ? 'animate-rise' : ''}
            style={{ animationDelay: `${index * 160}ms` }}
          >
            <path fill="url(#snow)" d={`M${x} ${y}l${half * 0.42} ${drop * 0.36} ${half * 0.16} ${drop * 0.08} ${half * 0.42} ${drop * 0.56}H${x - half}Z`} />
            <path
              fill="url(#shade)"
              d={`M${x} ${y}l${half * -0.45} ${drop * 0.4} ${half * -0.12} ${drop * 0.1} ${half * -0.43} ${drop * 0.5}h${half * 0.95}l${half * 0.13} ${drop * -0.3} ${half * -0.2} ${drop * -0.18} ${half * 0.24} ${drop * -0.2} ${half * -0.17} ${drop * -0.12}Z`}
            />
          </g>
        )
      })}
      <path fill="#3f7079" d="m0 690 180-70 170 60 190-70 200 80 210-60 190 50 160-50 140 40v130H0Z" />
      <path fill="#0d3b45" d="M0 750c180-50 330-30 520 0s380 20 540-10 270-20 380 0v60H0Z" />
      {/* Deodar trees */}
      {[70, 120, 158, 610, 660, 1090, 1128, 1180, 1300, 1370].map((x, i) => (
        <path
          key={x}
          fill="#0d3b45"
          transform={`translate(${x} ${755 - (i % 3) * 5}) scale(${1 + (i % 3) * 0.3})`}
          d="m0-58 11 20-6-2 11 20-7-2 13 26h-44l13-26-7 2 11-20-6 2Z"
        />
      ))}
    </svg>
  )
}
