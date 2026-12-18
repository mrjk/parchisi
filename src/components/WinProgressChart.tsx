import type { PlayerColor } from '../game/constants'
import type { MatchEvent, MatchStats } from '../game/matchStats'

type Props = {
  stats: MatchStats
  /** Color per playerIndex. */
  colors: PlayerColor[]
  /** Display name per playerIndex. */
  names: string[]
}

/** Player color, or neutral ink for the legend samples. */
type IconColor = PlayerColor | 'neutral'

const W = 320
const H = 150
const PAD_L = 26
const PAD_R = 8
const PAD_T = 8
const PAD_B = 16
const PLOT_W = W - PAD_L - PAD_R
const PLOT_H = H - PAD_T - PAD_B

function eventText(e: MatchEvent, turn: number, names: string[]): string {
  const who = names[e.player] ?? `Player ${e.player + 1}`
  switch (e.kind) {
    case 'capture':
      return `Turn ${turn}: ${names[e.by ?? -1] ?? 'Opponent'} captured a piece of ${who}`
    case 'nestReturn':
      return `Turn ${turn}: ${who} rolled 3 doubles - piece back to nest`
    case 'finish':
      return `Turn ${turn}: ${who} brought a piece home`
  }
}

function CaptureIcon({ color }: { color: IconColor }) {
  return (
    <>
      <circle r={5.5} className={`win-chart-icon-bg win-chart-stroke--${color}`} />
      <path d="M-2.4 -2.4 L2.4 2.4 M2.4 -2.4 L-2.4 2.4" className="win-chart-icon-x" />
    </>
  )
}

function NestReturnIcon({ color }: { color: IconColor }) {
  return (
    <>
      <rect
        x={-7}
        y={-5}
        width={14}
        height={10}
        rx={3}
        className={`win-chart-icon-penalty win-chart-stroke--${color}`}
      />
      <text className="win-chart-icon-text" y={2.6} textAnchor="middle">
        ×3
      </text>
    </>
  )
}

function FinishIcon({ color }: { color: IconColor }) {
  // 5-point star, r=5.5
  const pts = Array.from({ length: 10 }, (_, i) => {
    const r = i % 2 === 0 ? 5.5 : 2.4
    const a = -Math.PI / 2 + (i * Math.PI) / 5
    return `${(r * Math.cos(a)).toFixed(2)},${(r * Math.sin(a)).toFixed(2)}`
  }).join(' ')
  return <polygon points={pts} className={`win-chart-icon-star win-chart-fill--${color}`} />
}

/**
 * End-of-game recap: each seat's progress toward victory (0-100 %) over the
 * match, with icons on lost pieces, 3-doubles nest returns and finished pieces.
 */
export default function WinProgressChart({ stats, colors, names }: Props) {
  const { timeline, events } = stats
  const n = Math.max(1, stats.players.length)
  if (timeline.length < 2) return null

  const lastTurn = timeline[timeline.length - 1]!.rolls / n
  const xMax = Math.max(1, Math.ceil(lastTurn))
  const x = (rolls: number) => PAD_L + (rolls / n / xMax) * PLOT_W
  const y = (pct: number) => PAD_T + PLOT_H - (pct / 100) * PLOT_H
  const turnOf = (sample: number) =>
    Math.max(1, Math.ceil((timeline[Math.min(sample, timeline.length - 1)]!.rolls) / n))

  const tickStep = Math.max(1, Math.ceil(xMax / 6 / 5) * 5)
  const ticks: number[] = []
  for (let t = 0; t <= xMax; t += tickStep) ticks.push(t)

  // Draw markers in a stable order: finishes under captures / penalties.
  const order: Record<MatchEvent['kind'], number> = { finish: 0, capture: 1, nestReturn: 2 }
  const markers = [...events].sort((a, b) => order[a.kind] - order[b.kind])

  return (
    <figure className="win-chart">
      <svg
        className="win-chart-svg"
        viewBox={`0 0 ${W} ${H}`}
        role="img"
        aria-label={`Progress toward victory over ${xMax} turns, with ${events.length} key events`}
      >
        {[0, 50, 100].map((pct) => (
          <g key={pct}>
            <line
              className={pct === 0 ? 'win-chart-axis' : 'win-chart-grid'}
              x1={PAD_L}
              x2={W - PAD_R}
              y1={y(pct)}
              y2={y(pct)}
            />
            <text className="win-chart-label" x={PAD_L - 4} y={y(pct) + 3} textAnchor="end">
              {pct}%
            </text>
          </g>
        ))}
        {ticks.map((t) => (
          <text
            key={t}
            className="win-chart-label"
            x={PAD_L + (t / xMax) * PLOT_W}
            y={H - 4}
            textAnchor="middle"
          >
            {t === 0 ? 'Turn 0' : t}
          </text>
        ))}

        {colors.map((color, i) => (
          <polyline
            key={i}
            className={`win-chart-line win-chart-stroke--${color}`}
            points={timeline
              .map((s) => `${x(s.rolls).toFixed(1)},${y(s.progress[i] ?? 0).toFixed(1)}`)
              .join(' ')}
          >
            <title>{names[i]}</title>
          </polyline>
        ))}

        {markers.map((e, k) => {
          const s = timeline[Math.min(e.sample, timeline.length - 1)]!
          const color = colors[e.player] ?? 'red'
          return (
            <g
              key={k}
              className="win-chart-marker"
              transform={`translate(${x(s.rolls).toFixed(1)} ${y(s.progress[e.player] ?? 0).toFixed(1)})`}
            >
              <title>{eventText(e, turnOf(e.sample), names)}</title>
              <circle r={8} className="win-chart-hit" />
              {e.kind === 'capture' ? (
                <CaptureIcon color={color} />
              ) : e.kind === 'nestReturn' ? (
                <NestReturnIcon color={color} />
              ) : (
                <FinishIcon color={color} />
              )}
            </g>
          )
        })}
      </svg>

      <figcaption className="win-chart-legend">
        {/* Series colors are named by the standings list right above. */}
        <span className="win-chart-legend-item">
          <svg viewBox="-8 -8 16 16" className="win-chart-legend-icon" aria-hidden="true">
            <CaptureIcon color="neutral" />
          </svg>
          Piece lost
        </span>
        <span className="win-chart-legend-item">
          <svg viewBox="-8 -8 16 16" className="win-chart-legend-icon" aria-hidden="true">
            <NestReturnIcon color="neutral" />
          </svg>
          3 doubles
        </span>
        <span className="win-chart-legend-item">
          <svg viewBox="-8 -8 16 16" className="win-chart-legend-icon" aria-hidden="true">
            <FinishIcon color="neutral" />
          </svg>
          Piece home
        </span>
      </figcaption>
    </figure>
  )
}
