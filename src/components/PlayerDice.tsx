import {
  useEffect,
  useRef,
  useState,
  type CSSProperties,
  type KeyboardEvent,
} from 'react'
import type { PlayerColor } from '../game/constants'
import type { HomeSeat } from '../game/homeSeats'
import {
  CAPTURE_BONUS,
  FINISH_BONUS,
  isBonusValue,
  MAX_CONSECUTIVE_DOUBLES,
} from '../game/rules'
import DieFace from './DieFace'
import PieceIconShape from './PieceIconShape'
import type { DiceColors, PieceIcon, PlayerStyle } from '../game/playerStyles'
import PlayerStylePanel from './PlayerStylePanel'

type BonusTone = 'plus10' | 'plus20'
type DoublesTone = 'green' | 'orange' | 'red'
type BadgeTone = BonusTone | DoublesTone

type DoublesBadge = { level: 1 | 2 | 3; tone: DoublesTone }

function bonusTone(value: number): BonusTone {
  if (value === CAPTURE_BONUS) return 'plus20'
  if (value === FINISH_BONUS) return 'plus10'
  return 'plus10'
}

type Props = {
  seat: HomeSeat
  color: PlayerColor
  /** 1-based display name: Player 1, Player 2, … */
  playerNumber: number
  isActive: boolean
  /** Player completed all pieces - hide dice; avatar keeps the outer HUD corner. */
  finished?: boolean
  phase: 'rolling' | 'moving' | 'won'
  lastRoll: [number, number] | null
  remainingDice: number[]
  /** Apply spent-die styling (current player while moving). */
  showSpent: boolean
  /** Grey out a prior turn's roll (inactive seat). */
  dimPrevious: boolean
  consecutiveDoubles: number
  /** UI-only tumble after roll click. */
  isRolling: boolean
  /**
   * Unplayable-roll pause: keep showing lastRoll instead of roll-prompt "?".
   * App holds rollingPlayerIndex + rollHandoffLock through the readable beat.
   */
  holdLastRoll?: boolean
  /** False while any seat is mid-tumble (blocks next seat from rolling early). */
  allowRoll: boolean
  /** Bump to pulse the doubles badge (3rd-doubles penalty beat). */
  doublesBadgeFlashId?: number
  /** Bump when this seat should take keyboard focus to roll. */
  rollFocusToken?: number
  /** Player's piece icon, also shown on the avatar. */
  icon?: PieceIcon
  /** Player's dice look (face gradient + pips). */
  diceColors?: DiceColors
  /**
   * Per-player look editing (avatar button → non-modal panel). Omit to make
   * the avatar plain (e.g. previews).
   */
  styleEdit?: {
    style: PlayerStyle
    themeColor: string
    colorName: string
    otherColors: readonly string[]
    onChange: (next: PlayerStyle) => void
  }
  onRoll: () => void
}

function dieSpent(
  faceSlot: 0 | 1,
  lastRoll: [number, number],
  remaining: number[],
): boolean {
  // Ignore bonuses so +10/+20 do not mask a spent rolled face.
  const rem = remaining.filter((v) => !isBonusValue(v))
  for (let i = 0; i <= faceSlot; i++) {
    const v = lastRoll[i]
    const idx = rem.indexOf(v)
    if (idx === -1) {
      // Earlier face also spent - keep scanning (both spent + only bonus left).
      if (i === faceSlot) return true
      continue
    }
    if (i === faceSlot) return false
    rem.splice(idx, 1)
  }
  return false
}

function ClusterBadge({
  label,
  ariaLabel,
  tone,
  flash,
}: {
  label: string
  ariaLabel: string
  tone: BadgeTone
  flash?: boolean
}) {
  return (
    <span
      className={[
        'cluster-badge',
        `cluster-badge--${tone}`,
        flash ? 'cluster-badge--flash' : '',
      ]
        .filter(Boolean)
        .join(' ')}
      aria-label={ariaLabel}
    >
      {label}
    </span>
  )
}

export default function PlayerDice({
  seat,
  color,
  playerNumber,
  isActive,
  finished = false,
  phase,
  lastRoll,
  remainingDice,
  showSpent,
  dimPrevious,
  consecutiveDoubles,
  isRolling,
  holdLastRoll = false,
  allowRoll,
  doublesBadgeFlashId = 0,
  rollFocusToken = 0,
  icon = 'crown',
  diceColors,
  styleEdit,
  onRoll,
}: Props) {
  const [styleOpen, setStyleOpen] = useState(false)
  const rowRef = useRef<HTMLDivElement>(null)
  // Roll-prompt look (faces / badges) vs clickability (arrow / button).
  const rollPrompt =
    !finished &&
    isActive &&
    phase === 'rolling' &&
    !isRolling &&
    !holdLastRoll
  const canRoll = rollPrompt && allowRoll

  useEffect(() => {
    if (!canRoll || rollFocusToken === 0) return
    rowRef.current?.focus({ preventScroll: true })
  }, [canRoll, rollFocusToken])
  // Clear prior score → "?" while waiting to roll. Tumble uses lastRoll + CSS.
  const faces: [number | null, number | null] =
    rollPrompt || !lastRoll ? [null, null] : lastRoll

  const bonusValues =
    isActive && phase === 'moving' && !isRolling
      ? remainingDice.filter(isBonusValue)
      : []

  /**
   * Doubles streak badge:
   * - After 1st doubles → ×1 green
   * - Next roll prompt → bump level, keep color
   * - After that roll → green if not doubles, orange (×2) / red (×3) if doubles
   */
  const [doublesBadge, setDoublesBadge] = useState<DoublesBadge | null>(null)
  useEffect(() => {
    if (!isActive || finished) {
      setDoublesBadge(null)
      return
    }

    // Hold prompt look until tumble ends - don't spoil doubles / penalty.
    if (isRolling) return

    if (consecutiveDoubles >= MAX_CONSECUTIVE_DOUBLES) {
      setDoublesBadge({ level: 3, tone: 'red' })
      return
    }

    // Extra-turn prompt: ×(streak+1), keep prior color.
    if (rollPrompt && consecutiveDoubles >= 1) {
      const level = (consecutiveDoubles + 1) as 2 | 3
      const fallbackTone: DoublesTone =
        consecutiveDoubles >= 2 ? 'orange' : 'green'
      setDoublesBadge((prev) => ({
        level,
        tone: prev?.tone ?? fallbackTone,
      }))
      return
    }

    if (phase !== 'moving') return

    if (consecutiveDoubles === 1) {
      setDoublesBadge({ level: 1, tone: 'green' })
      return
    }
    if (consecutiveDoubles === 2) {
      setDoublesBadge({ level: 2, tone: 'orange' })
      return
    }
    // Streak broken on 2nd/3rd launch - keep level, turn green.
    if (consecutiveDoubles === 0) {
      setDoublesBadge((prev) =>
        prev ? { level: prev.level, tone: 'green' } : null,
      )
    }
  }, [
    isActive,
    finished,
    rollPrompt,
    consecutiveDoubles,
    phase,
    isRolling,
  ])

  const [badgeFlashing, setBadgeFlashing] = useState(false)
  useEffect(() => {
    if (doublesBadgeFlashId === 0) return
    setBadgeFlashing(true)
    const t = window.setTimeout(() => setBadgeFlashing(false), 400)
    return () => window.clearTimeout(t)
  }, [doublesBadgeFlashId])

  const slotClass = [
    'board-dice-slot',
    `board-dice-slot--${seat}`,
    isActive ? 'board-dice-slot--active' : '',
    finished ? 'board-dice-slot--finished' : '',
  ]
    .filter(Boolean)
    .join(' ')

  const arrowClass = [
    'dice-roll-arrow',
    `dice-roll-arrow--${seat}`,
    canRoll ? 'dice-roll-arrow--visible' : '',
  ]
    .filter(Boolean)
    .join(' ')

  const bubbleClass = [
    'dice-bubble',
    rollPrompt ? 'dice-bubble--roll-prompt' : '',
  ]
    .filter(Boolean)
    .join(' ')

  const rowClass = [
    'player-dice-row',
    canRoll ? 'player-dice-row--rollable' : '',
  ]
    .filter(Boolean)
    .join(' ')

  function handleRowKeyDown(e: KeyboardEvent<HTMLDivElement>) {
    if (!canRoll) return
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault()
      onRoll()
    }
  }

  return (
    <div
      className={slotClass}
      style={
        diceColors
          ? ({
              // --dice-* = player's base; state faces (empty/spent/dimmed) tint from it.
              '--dice-from': diceColors.from,
              '--dice-to': diceColors.to,
              '--dice-pip': diceColors.pip,
              '--die-face-from': diceColors.from,
              '--die-face-to': diceColors.to,
              '--die-pip': diceColors.pip,
            } as CSSProperties)
          : undefined
      }
    >
      <div
        ref={rowRef}
        className={rowClass}
        onClick={canRoll ? onRoll : undefined}
        onKeyDown={canRoll ? handleRowKeyDown : undefined}
        role={canRoll ? 'button' : undefined}
        tabIndex={canRoll ? 0 : undefined}
        aria-label={
          canRoll
            ? `Player ${playerNumber}: roll dice`
            : `Player ${playerNumber} dice`
        }
      >
        {/* Keep main in layout when finished so the desk size/position stay fixed. */}
        <div className="player-dice-main" aria-hidden={finished}>
          <div className="dice-bubble-wrap">
            <svg
              className={arrowClass}
              viewBox="0 0 100 110"
              aria-hidden
            >
              <defs>
                <linearGradient
                  id={`dice-arrow-grad-${seat}`}
                  x1="0"
                  y1="0"
                  x2="0"
                  y2="1"
                >
                  <stop offset="0%" stopColor="var(--arrow-grad-top)" />
                  <stop offset="100%" stopColor="var(--arrow-grad-bottom)" />
                </linearGradient>
              </defs>
              <path
                d="M50 6 L92 42 H70 V104 H30 V42 H8 Z"
                fill={`url(#dice-arrow-grad-${seat})`}
                stroke="var(--arrow-border)"
                strokeWidth="6"
                strokeLinejoin="miter"
                paintOrder="stroke fill"
              />
            </svg>
            <div className={bubbleClass}>
              <div className="dice-faces">
                <DieFace
                  face={faces[0]}
                  spent={
                    !isRolling &&
                    showSpent &&
                    lastRoll !== null &&
                    dieSpent(0, lastRoll, remainingDice)
                  }
                  dimmed={!isRolling && dimPrevious}
                  empty={!isRolling && faces[0] === null}
                  tumbling={isRolling}
                />
                <DieFace
                  face={faces[1]}
                  spent={
                    !isRolling &&
                    showSpent &&
                    lastRoll !== null &&
                    dieSpent(1, lastRoll, remainingDice)
                  }
                  dimmed={!isRolling && dimPrevious}
                  empty={!isRolling && faces[1] === null}
                  tumbling={isRolling}
                />
              </div>
            </div>
          </div>

          <div
            className="cluster-badges"
            aria-hidden={bonusValues.length === 0 && doublesBadge === null}
          >
            <div className="cluster-badges-top">
              {bonusValues.map((value, i) => (
                <ClusterBadge
                  key={`bonus-${i}-${value}`}
                  label={`+${value}`}
                  ariaLabel={`Bonus +${value}`}
                  tone={bonusTone(value)}
                />
              ))}
            </div>
            <div className="cluster-badges-bottom">
              {doublesBadge ? (
                <ClusterBadge
                  label={`×${doublesBadge.level}`}
                  ariaLabel={`${doublesBadge.level} consecutive doubles`}
                  tone={doublesBadge.tone}
                  flash={badgeFlashing}
                />
              ) : null}
            </div>
          </div>
        </div>

        <div className="player-dice-identity">
          {styleEdit ? (
            <button
              type="button"
              className={`player-avatar player-avatar--${color} player-avatar--editable`}
              aria-label={`Player ${playerNumber}: change color, icon and dice`}
              aria-expanded={styleOpen}
              // Inside the roll row: never let this click/key roll the dice.
              onClick={(e) => {
                e.stopPropagation()
                setStyleOpen((open) => !open)
              }}
              onKeyDown={(e) => e.stopPropagation()}
            >
              {icon !== 'none' ? (
                <svg className="player-avatar-icon" viewBox="-1 -1 2 2" aria-hidden>
                  <PieceIconShape icon={icon} r={1.35} />
                </svg>
              ) : null}
              <span className="player-avatar-edit" aria-hidden>
                <svg viewBox="0 0 24 24">
                  <path
                    fill="currentColor"
                    d="M3 17.25V21h3.75L17.81 9.94l-3.75-3.75L3 17.25Zm17.71-10.21a1 1 0 0 0 0-1.41l-2.34-2.34a1 1 0 0 0-1.41 0l-1.83 1.83 3.75 3.75 1.83-1.83Z"
                  />
                </svg>
              </span>
            </button>
          ) : (
            <span
              className={`player-avatar player-avatar--${color}`}
              aria-hidden
            >
              {icon !== 'none' ? (
                <svg className="player-avatar-icon" viewBox="-1 -1 2 2">
                  <PieceIconShape icon={icon} r={1.35} />
                </svg>
              ) : null}
            </span>
          )}
          <p className="player-dice-name">
            <span className="player-dice-name-label">Player {playerNumber}</span>
          </p>
        </div>
      </div>
      {styleEdit && styleOpen ? (
        <PlayerStylePanel
          playerNumber={playerNumber}
          style={styleEdit.style}
          themeColor={styleEdit.themeColor}
          colorName={styleEdit.colorName}
          otherColors={styleEdit.otherColors}
          onChange={styleEdit.onChange}
          onClose={() => setStyleOpen(false)}
        />
      ) : null}
    </div>
  )
}
