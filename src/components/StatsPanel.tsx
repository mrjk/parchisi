import { useEffect, useId, useLayoutEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { TRACK_LENGTH, type PlayerColor } from '../game/constants'
import type { HomeSeat } from '../game/homeSeats'
import {
  FAIRNESS_CHI2_SKEW,
  FAIRNESS_MIN_ROLLS,
  fairnessSummary,
  finishedCount,
  formatPlayTime,
  matchGlobalTotals,
  matchTurnsPlayed,
  PIECE_PROGRESS_MAX,
  PLAYER_PROGRESS_MAX,
  playerProgressPercent,
  rankPlayersByProgress,
  type DiceValueMode,
  type MatchStats,
} from '../game/matchStats'
import DiceValueChart from './DiceValueChart'
import type { GameState } from '../game/types'
import DialogWindow from './DialogWindow'

type Props = {
  game: GameState
  matchStats: MatchStats
  seatColors: Record<HomeSeat, PlayerColor>
  /** Display name per color (follows custom player colors). */
  colorNames?: Partial<Record<PlayerColor, string>>
  onClose: () => void
}

function fairnessLabelText(
  label: ReturnType<typeof fairnessSummary>['label'],
): string {
  switch (label) {
    case 'tooFew':
      return `Need at least ${FAIRNESS_MIN_ROLLS} rolls`
    case 'balanced':
      return 'Balanced'
    case 'skewed':
      return 'Skewed'
  }
}

const POPOVER_GAP_PX = 6
const POPOVER_VIEW_PAD_PX = 8
const POPOVER_MAX_WIDTH_PX = 256

function InfoPopover({
  title,
  children,
}: {
  title: string
  children: string
}) {
  const [open, setOpen] = useState(false)
  const [coords, setCoords] = useState<{ top: number; left: number } | null>(
    null,
  )
  const popoverId = useId()
  const rootRef = useRef<HTMLSpanElement>(null)
  const popoverRef = useRef<HTMLSpanElement>(null)

  useLayoutEffect(() => {
    if (!open) {
      setCoords(null)
      return
    }

    const place = () => {
      const anchor = rootRef.current
      if (!anchor) return
      const rect = anchor.getBoundingClientRect()
      const popover = popoverRef.current
      const width = Math.min(
        popover?.offsetWidth || POPOVER_MAX_WIDTH_PX,
        window.innerWidth - POPOVER_VIEW_PAD_PX * 2,
      )
      let left = rect.left
      left = Math.min(
        left,
        window.innerWidth - width - POPOVER_VIEW_PAD_PX,
      )
      left = Math.max(POPOVER_VIEW_PAD_PX, left)
      let top = rect.bottom + POPOVER_GAP_PX
      const height = popover?.offsetHeight ?? 0
      if (
        height > 0 &&
        top + height > window.innerHeight - POPOVER_VIEW_PAD_PX
      ) {
        top = Math.max(
          POPOVER_VIEW_PAD_PX,
          rect.top - height - POPOVER_GAP_PX,
        )
      }
      setCoords({ top, left })
    }

    place()
    window.addEventListener('resize', place)
    window.addEventListener('scroll', place, true)
    return () => {
      window.removeEventListener('resize', place)
      window.removeEventListener('scroll', place, true)
    }
  }, [open, children])

  useEffect(() => {
    if (!open) return

    const onPointerDown = (event: PointerEvent) => {
      const target = event.target as Node
      if (
        rootRef.current?.contains(target) ||
        popoverRef.current?.contains(target)
      ) {
        return
      }
      setOpen(false)
    }

    document.addEventListener('pointerdown', onPointerDown)
    return () => {
      document.removeEventListener('pointerdown', onPointerDown)
    }
  }, [open])

  return (
    <span className="stats-info" ref={rootRef}>
      <button
        type="button"
        className="stats-info-btn"
        aria-label={title}
        aria-expanded={open}
        aria-controls={open ? popoverId : undefined}
        onClick={() => setOpen((v) => !v)}
      >
        i
      </button>
      {open
        ? createPortal(
            <span
              ref={popoverRef}
              id={popoverId}
              className="stats-info-popover"
              role="note"
              style={
                coords
                  ? { top: coords.top, left: coords.left }
                  : { top: 0, left: 0, visibility: 'hidden' }
              }
            >
              {children}
            </span>,
            document.body,
          )
        : null}
    </span>
  )
}

export default function StatsPanel({
  game,
  matchStats,
  seatColors,
  colorNames,
  onClose,
}: Props) {
  const [now, setNow] = useState(() => Date.now())
  const [valueMode, setValueMode] = useState<DiceValueMode>('playable')
  useEffect(() => {
    const id = window.setInterval(() => setNow(Date.now()), 1000)
    return () => window.clearInterval(id)
  }, [])

  const turns = matchTurnsPlayed(matchStats)
  const playTime = formatPlayTime(now - matchStats.startedAt)
  const totals = matchGlobalTotals(matchStats)
  const ranks = rankPlayersByProgress(game.seats, game.pieces)

  return (
    <DialogWindow
      title="Match stats"
      titleId="stats-title"
      className="stats-dialog"
      onClose={onClose}
      closeLabel="Close stats"
    >
      <div className="stats-body">
        <p className="stats-hint">Current match only. Resets on New game / Leave.</p>

        <section className="stats-overview" aria-label="Match overview">
          <dl className="stats-metrics stats-overview-meta">
            <div className="stats-metric">
              <dt>Turns</dt>
              <dd>{turns}</dd>
            </div>
            <div className="stats-metric">
              <dt>Play time</dt>
              <dd>{playTime}</dd>
            </div>
          </dl>

          <div className="stats-overview-block">
            <h3 className="stats-overview-title">Rank</h3>
            <ol className="stats-rank-list">
              {ranks.map((row) => {
                const seat = game.seats[row.playerIndex]!
                const color = seatColors[seat]
                return (
                  <li key={seat} className="stats-rank-row">
                    <span className="stats-rank-place">#{row.rank}</span>
                    <span className={`win-swatch win-swatch--${color}`} />
                    <span className="stats-rank-name">
                      Player {row.playerIndex + 1}
                    </span>
                    <span className="stats-rank-progress">{row.progress}%</span>
                    <span
                      className="stats-progress-bar stats-rank-bar"
                      role="meter"
                      aria-valuenow={row.progress}
                      aria-valuemin={0}
                      aria-valuemax={100}
                      aria-label={`Player ${row.playerIndex + 1} progress`}
                    >
                      <span
                        className={`stats-progress-fill stats-progress-fill--${color}`}
                        style={{ width: `${row.progress}%` }}
                      />
                    </span>
                  </li>
                )
              })}
            </ol>
          </div>

          <div className="stats-overview-block">
            <h3 className="stats-overview-title">Match totals</h3>
            <dl className="stats-metrics">
              <div className="stats-metric">
                <dt>Eaten</dt>
                <dd>{totals.eaten}</dd>
              </div>
              <div className="stats-metric">
                <dt>Was eaten</dt>
                <dd>{totals.lost}</dd>
              </div>
              <div className="stats-metric">
                <dt>
                  Return to home
                  <InfoPopover title="What return to home counts">
                    Returns caused by triple double dice rolls.
                  </InfoPopover>
                </dt>
                <dd>{totals.nestReturns}</dd>
              </div>
            </dl>
          </div>
        </section>

        <div
          className="stats-values-toggle"
          role="radiogroup"
          aria-label="Dice value chart mode"
        >
          <span className="stats-values-toggle-label">Values chart:</span>
          {(
            [
              ['playable', 'Die or sum'],
              ['sum', 'Sum only'],
            ] as const
          ).map(([mode, text]) => (
            <button
              key={mode}
              type="button"
              role="radio"
              aria-checked={valueMode === mode}
              className={`stats-values-toggle-btn${valueMode === mode ? ' is-active' : ''}`}
              onClick={() => setValueMode(mode)}
            >
              {text}
            </button>
          ))}
        </div>

        <div className="stats-players">
          {game.seats.map((seat, playerIndex) => {
            const color = seatColors[seat]
            const player = matchStats.players[playerIndex]
            if (!player) return null
            const progress = playerProgressPercent(
              game.seats,
              game.pieces,
              playerIndex,
            )
            const finished = finishedCount(game.pieces, playerIndex)
            const fair = fairnessSummary(player)
            const maxBar = Math.max(
              1,
              ...player.faceCounts,
              ...player.doublesFaceCounts,
            )

            return (
              <section
                key={seat}
                className="stats-player"
                aria-label={`Player ${playerIndex + 1} ${colorNames?.[color] ?? color}`}
              >
                <header className="stats-player-header">
                  <span className={`win-swatch win-swatch--${color}`} />
                  <span className="stats-player-name">
                    Player {playerIndex + 1}
                  </span>
                </header>

                <dl className="stats-metrics">
                  <div className="stats-metric">
                    <dt>Eaten</dt>
                    <dd>{player.eaten}</dd>
                  </div>
                  <div className="stats-metric">
                    <dt>Lost</dt>
                    <dd>{player.lost}</dd>
                  </div>
                  <div className="stats-metric">
                    <dt>Finished</dt>
                    <dd>{finished}</dd>
                  </div>
                  <div className="stats-metric">
                    <dt>
                      Nest returns
                      <InfoPopover title="What nest returns count">
                        Returns caused by triple double dice rolls.
                      </InfoPopover>
                    </dt>
                    <dd>{player.nestReturns}</dd>
                  </div>
                  <div className="stats-metric">
                    <dt>
                      Progress
                      <InfoPopover title="How progress is calculated">
                        {`Each piece scores 0-${PIECE_PROGRESS_MAX}: nest 0, track steps from your start (0 at start), home corridor ${TRACK_LENGTH}+index, finished ${PIECE_PROGRESS_MAX}. Player total / ${PLAYER_PROGRESS_MAX}, shown as %.`}
                      </InfoPopover>
                    </dt>
                    <dd>
                      <span className="stats-progress-value">{progress}%</span>
                    </dd>
                  </div>
                  <div className="stats-metric stats-metric--progress-bar">
                    <span
                      className="stats-progress-bar"
                      role="meter"
                      aria-valuenow={progress}
                      aria-valuemin={0}
                      aria-valuemax={100}
                      aria-label={`${progress}% progress`}
                    >
                      <span
                        className={`stats-progress-fill stats-progress-fill--${color}`}
                        style={{ width: `${progress}%` }}
                      />
                    </span>
                  </div>
                </dl>

                <div className="stats-dice">
                  <div className="stats-dice-header">
                    <span>Dice</span>
                    <InfoPopover title="How dice fairness is calculated">
                      {`Each roll adds both die faces to the grey bars (1-6). Orange bars count how many times that face was rolled as doubles (1-1 … 6-6). Fairness uses a chi-square test vs equal faces (skewed if chi-square > ${FAIRNESS_CHI2_SKEW} after ${FAIRNESS_MIN_ROLLS}+ rolls). Doubles expected rate is 1/6. Neness Mode and debug rolls can bias the sample.`}
                    </InfoPopover>
                  </div>
                  <p className="stats-dice-legend">
                    <span className="stats-dice-legend-item">
                      <span className="stats-dice-legend-swatch" />
                      Face counts
                    </span>
                    <span className="stats-dice-legend-item">
                      <span className="stats-dice-legend-swatch stats-dice-legend-swatch--doubles" />
                      Doubles of that face
                    </span>
                  </p>
                  <div
                    className="stats-face-bars"
                    aria-label="Face frequencies and doubles"
                  >
                    {player.faceCounts.map((count, i) => {
                      const face = i + 1
                      const doublesCount = player.doublesFaceCounts[i] ?? 0
                      const faceHeightPct = count > 0 ? (100 * count) / maxBar : 0
                      const doublesHeightPct =
                        doublesCount > 0 ? (100 * doublesCount) / maxBar : 0
                      return (
                        <div key={face} className="stats-face">
                          <div className="stats-face-pair">
                            <span
                              className="stats-face-bar"
                              style={{ height: `${faceHeightPct}%` }}
                              title={`Face ${face}: ${count}`}
                              aria-label={`Face ${face}: ${count}`}
                            />
                            <span
                              className="stats-face-bar stats-face-bar--doubles"
                              style={{ height: `${doublesHeightPct}%` }}
                              title={`Doubles ${face}-${face}: ${doublesCount}`}
                              aria-label={`Doubles ${face}: ${doublesCount}`}
                            />
                          </div>
                          <div className="stats-face-counts" aria-hidden="true">
                            <span>{count}</span>
                            <span className="stats-face-count--doubles">
                              {doublesCount}
                            </span>
                          </div>
                          <span className="stats-face-die" aria-hidden="true">
                            {face}
                          </span>
                        </div>
                      )
                    })}
                  </div>
                  <div className="stats-dice-header stats-values-header">
                    <span>
                      {valueMode === 'playable' ? 'Playable values' : 'Dice sums'}
                    </span>
                    <InfoPopover title="How the values chart works">
                      {valueMode === 'playable'
                        ? 'Bars: share of your rolls where each value was available, using one die or the sum of both (5 = a 5, 1+4 or 2+3). A roll counts once per value, so bars do not add up to 100%. Curve: fair-dice probability (e.g. 5 is available in 15/36 ≈ 42% of rolls; 7-12 only via the sum).'
                        : 'Bars: share of your rolls by total of both dice (2-12). Curve: fair-dice probability, peaking at 7 (6/36 ≈ 17%).'}
                    </InfoPopover>
                  </div>
                  <p className="stats-dice-legend">
                    <span className="stats-dice-legend-item">
                      <span className="stats-dice-legend-swatch" />
                      Your rolls
                    </span>
                    <span className="stats-dice-legend-item">
                      <span className="stats-dice-legend-swatch stats-dice-legend-swatch--curve" />
                      Fair-dice probability
                    </span>
                  </p>
                  <DiceValueChart
                    player={player}
                    mode={valueMode}
                    label={`Player ${playerIndex + 1}`}
                  />
                  <p className="stats-dice-summary">
                    {fairnessLabelText(fair.label)}
                    {player.rolls > 0
                      ? ` · ${player.rolls} rolls · doubles ${Math.round((fair.doublesRate ?? 0) * 100)}% (exp. ${Math.round(fair.expectedDoublesRate * 100)}%)`
                      : ' · no rolls yet'}
                  </p>
                </div>
              </section>
            )
          })}
        </div>
      </div>

      <button type="button" className="play-btn settings-done-btn" onClick={onClose}>
        Done
      </button>
    </DialogWindow>
  )
}
