import {
  diceValueDistribution,
  type DiceValueMode,
  type PlayerMatchStats,
} from '../game/matchStats'

type Props = {
  player: PlayerMatchStats
  mode: DiceValueMode
  /** Accessible name prefix, e.g. "Player 1". */
  label: string
}

const W = 240
const H = 84
const PAD_TOP = 6
const PAD_BOTTOM = 14
const PAD_X = 2
const PLOT_H = H - PAD_TOP - PAD_BOTTOM

function pct(p: number): string {
  return `${Math.round(p * 100)}%`
}

/**
 * Observed share of rolls per value (bars) vs fair-dice probability (curve).
 * Pure SVG; per-slot <title> gives the hover tooltip.
 */
export default function DiceValueChart({ player, mode, label }: Props) {
  const rows = diceValueDistribution(player, mode)
  const slotW = (W - PAD_X * 2) / rows.length
  const barW = Math.min(10, slotW * 0.55)
  const peak = Math.max(0.05, ...rows.map((r) => Math.max(r.observed, r.expected)))
  // Round the scale up to the next 10% so the curve never touches the top.
  const yMax = Math.min(1, Math.ceil(peak * 10 + 0.0001) / 10)
  const y = (p: number) => PAD_TOP + PLOT_H - (p / yMax) * PLOT_H
  const cx = (i: number) => PAD_X + slotW * i + slotW / 2
  const baseline = PAD_TOP + PLOT_H
  const curve = rows.map((r, i) => `${cx(i).toFixed(1)},${y(r.expected).toFixed(1)}`).join(' ')
  const modeText = mode === 'playable' ? 'playable values' : 'sums'

  return (
    <svg
      className="stats-values-chart"
      viewBox={`0 0 ${W} ${H}`}
      role="img"
      aria-label={`${label}: observed ${modeText} vs fair-dice probability`}
    >
      <line
        className="stats-values-axis"
        x1={PAD_X}
        x2={W - PAD_X}
        y1={baseline}
        y2={baseline}
      />
      <text className="stats-values-scale" x={W - PAD_X} y={PAD_TOP + 4} textAnchor="end">
        {pct(yMax)}
      </text>
      {rows.map((r, i) => {
        const top = y(r.observed)
        const h = baseline - top
        return (
          <g key={r.value} className="stats-values-slot">
            <title>
              {`${r.value}: ${r.count} rolls (${pct(r.observed)}) · fair ${r.ways}/36 (${pct(r.expected)})`}
            </title>
            <rect
              className="stats-values-hit"
              x={cx(i) - slotW / 2}
              y={PAD_TOP}
              width={slotW}
              height={PLOT_H}
            />
            {h > 0 ? (
              <rect
                className="stats-values-bar"
                x={cx(i) - barW / 2}
                y={top}
                width={barW}
                height={h}
                rx={1.5}
              />
            ) : null}
            <text
              className={`stats-values-tick${r.value === 5 ? ' stats-values-tick--exit' : ''}`}
              x={cx(i)}
              y={H - 3}
              textAnchor="middle"
            >
              {r.value}
            </text>
          </g>
        )
      })}
      <polyline className="stats-values-curve" points={curve} />
      {rows.map((r, i) => (
        <circle
          key={r.value}
          className="stats-values-dot"
          cx={cx(i)}
          cy={y(r.expected)}
          r={2}
        />
      ))}
    </svg>
  )
}
