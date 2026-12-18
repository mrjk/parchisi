import type { PlayerColor } from '../game/constants'
import type { MatchStats } from '../game/matchStats'
import WinMedals from './WinMedals'
import WinProgressChart from './WinProgressChart'

type Props = {
  /** Finish order (1st … last). */
  standings: PlayerColor[]
  /** Display name per color (follows custom player colors). */
  colorNames?: Partial<Record<PlayerColor, string>>
  /** Match history for the progress recap chart (optional). */
  matchStats?: MatchStats
  /** Color per playerIndex (chart series order). */
  playerColors?: PlayerColor[]
  onNewGame: () => void
}

function defaultName(color: PlayerColor): string {
  return color.charAt(0).toUpperCase() + color.slice(1)
}

export default function WinScreen({
  standings,
  colorNames,
  matchStats,
  playerColors,
  onNewGame,
}: Props) {
  const winner = standings[0]
  const nameOf = (c: PlayerColor) => colorNames?.[c] ?? defaultName(c)
  return (
    <div className="win-screen" role="dialog" aria-label="Game over">
      {winner ? (
        <p className="win-message">
          <span className={`win-swatch win-swatch--${winner}`} />
          {nameOf(winner)} wins
        </p>
      ) : null}
      {standings.length > 1 ? (
        <ol className="win-standings">
          {standings.map((color, i) => (
            <li key={`${color}-${i}`}>
              <span className={`win-swatch win-swatch--${color}`} />
              {i + 1}. {nameOf(color)}
            </li>
          ))}
        </ol>
      ) : null}
      {matchStats && playerColors ? (
        <WinMedals
          stats={matchStats}
          colors={playerColors}
          names={playerColors.map(nameOf)}
        />
      ) : null}
      {matchStats && playerColors ? (
        <WinProgressChart
          stats={matchStats}
          colors={playerColors}
          names={playerColors.map(nameOf)}
        />
      ) : null}
      <button type="button" className="play-btn" onClick={onNewGame}>
        New game
      </button>
    </div>
  )
}
