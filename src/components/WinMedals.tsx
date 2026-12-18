import type { PlayerColor } from '../game/constants'
import { matchMedals, type Medal, type MatchStats } from '../game/matchStats'

type Props = {
  stats: MatchStats
  /** Color per playerIndex. */
  colors: PlayerColor[]
  /** Display name per playerIndex. */
  names: string[]
}

const MEDAL_COPY: Record<
  Medal['kind'],
  { icon: string; title: string; detail: (m: Medal) => string; hint: string }
> = {
  topEater: {
    icon: '🍴',
    title: 'Top eater',
    detail: (m) => `${m.value} capture${m.value === 1 ? '' : 's'}`,
    hint: 'Captured the most opponent pieces.',
  },
  mostEaten: {
    icon: '🎯',
    title: 'Favorite target',
    detail: (m) => `${m.value} piece${m.value === 1 ? '' : 's'} lost`,
    hint: 'Had the most pieces captured.',
  },
  unluckiest: {
    icon: '🌧️',
    title: 'Unluckiest',
    detail: (m) => `avg roll ${m.value.toFixed(1)} (fair: 7)`,
    hint: 'Lowest dice totals compared with fair dice (ties: most 3-doubles penalties).',
  },
}

/** End-of-match medals: top eater, most eaten, unluckiest. */
export default function WinMedals({ stats, colors, names }: Props) {
  const medals = matchMedals(stats)
  if (medals.length === 0) return null
  return (
    <ul className="win-medals" aria-label="Medals">
      {medals.map((m) => {
        const copy = MEDAL_COPY[m.kind]
        const who = m.players.map((i) => names[i] ?? `Player ${i + 1}`).join(' & ')
        return (
          <li
            key={m.kind}
            className={`win-medal win-medal--${m.kind}`}
            title={`${copy.title}: ${copy.hint}`}
          >
            <span className="win-medal-badge" aria-hidden="true">
              {copy.icon}
            </span>
            <span className="win-medal-text">
              <span className="win-medal-title">{copy.title}</span>
              <span className="win-medal-who">
                {m.players.map((i) => (
                  <span
                    key={i}
                    className={`win-swatch win-swatch--${colors[i] ?? 'red'}`}
                  />
                ))}
                {who}
              </span>
              <span className="win-medal-detail">{copy.detail(m)}</span>
            </span>
          </li>
        )
      })}
    </ul>
  )
}
