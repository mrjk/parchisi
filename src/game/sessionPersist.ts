import {
  ANIMATION_SPEED_DEFAULT,
  ANIMATION_SPEED_MAX,
  ANIMATION_SPEED_MIN,
  HOME_COLOR_COMBO_COUNT,
  MIDDLE_SHRINK_MAX,
  type BoardSettings,
} from './boardSettings'
import { TRACK_LENGTH } from './constants'
import { HOME_SEATS, type HomeSeat } from './homeSeats'
import {
  emptyMatchStats,
  parseMatchStats,
  type MatchStats,
} from './matchStats'
import { HOME_LENGTH, PIECES_PER_PLAYER } from './rules'
import type { EndCondition, GameState, PiecePos, TurnPhase } from './types'
import { DEFAULT_THEME_ID, isThemeId } from './themes'
import { parsePlayerStyles } from './playerStyles'

export const SESSION_STORAGE_KEY = 'parchisi.session.v1'
export const SESSION_VERSION = 1 as const

export type PersistedSession = {
  version: typeof SESSION_VERSION
  settings: BoardSettings
  playerCount: 2 | 3 | 4
  /** When true (default), play out placings until one unfinished player remains. */
  playUntilOneLeft: boolean
  game: GameState | null
  playerLastRolls: ([number, number] | null)[]
  /** Per-seat match stats; empty when no game. */
  matchStats: MatchStats
}

const HOME_SEAT_SET = new Set<string>(HOME_SEATS)
const TURN_PHASES = new Set<TurnPhase>(['rolling', 'moving', 'won'])
const END_CONDITIONS = new Set<EndCondition>(['firstWins', 'untilOneLeft'])

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function isDieFace(n: unknown): n is number {
  return typeof n === 'number' && Number.isInteger(n) && n >= 1 && n <= 6
}

function isDiePair(value: unknown): value is [number, number] {
  return (
    Array.isArray(value) &&
    value.length === 2 &&
    isDieFace(value[0]) &&
    isDieFace(value[1])
  )
}

function isHomeSeat(value: unknown): value is HomeSeat {
  return typeof value === 'string' && HOME_SEAT_SET.has(value)
}

function isPiecePos(value: unknown): value is PiecePos {
  if (!isRecord(value) || typeof value.kind !== 'string') return false
  switch (value.kind) {
    case 'nest':
    case 'finished':
      return true
    case 'track':
      return (
        typeof value.index === 'number' &&
        Number.isInteger(value.index) &&
        value.index >= 0 &&
        value.index < TRACK_LENGTH
      )
    case 'home':
      return (
        typeof value.index === 'number' &&
        Number.isInteger(value.index) &&
        value.index >= 0 &&
        value.index < HOME_LENGTH
      )
    default:
      return false
  }
}

function parseBoardSettings(value: unknown): BoardSettings | null {
  if (!isRecord(value)) return null
  const {
    caseNumbers,
    caseNumberShift,
    homeColorCombo,
    middleShrink,
    animationSpeed,
    debugMode,
    soundEnabled,
    easyRoll,
    speedfast,
    easyEntropy,
    theme,
    playerStyles,
  } = value
  if (
    !(caseNumbers === 'normal' || caseNumbers === 'multi') ||
    typeof caseNumberShift !== 'number' ||
    !Number.isInteger(caseNumberShift) ||
    caseNumberShift < 1 ||
    caseNumberShift > TRACK_LENGTH ||
    typeof homeColorCombo !== 'number' ||
    !Number.isInteger(homeColorCombo) ||
    homeColorCombo < 1 ||
    homeColorCombo > HOME_COLOR_COMBO_COUNT ||
    typeof middleShrink !== 'number' ||
    !Number.isInteger(middleShrink) ||
    middleShrink < 0 ||
    middleShrink > MIDDLE_SHRINK_MAX
  ) {
    return null
  }
  if (
    animationSpeed !== undefined &&
    (typeof animationSpeed !== 'number' ||
      !Number.isInteger(animationSpeed) ||
      animationSpeed < ANIMATION_SPEED_MIN ||
      animationSpeed > ANIMATION_SPEED_MAX)
  ) {
    return null
  }
  if (debugMode !== undefined && typeof debugMode !== 'boolean') return null
  if (soundEnabled !== undefined && typeof soundEnabled !== 'boolean') return null
  if (easyRoll !== undefined && typeof easyRoll !== 'boolean') return null
  if (speedfast !== undefined && typeof speedfast !== 'boolean') return null
  if (easyEntropy !== undefined && typeof easyEntropy !== 'boolean') return null
  // Unknown theme (e.g. removed later) falls back to default instead of
  // discarding the whole session.
  const themeId = isThemeId(theme) ? theme : DEFAULT_THEME_ID
  return {
    caseNumbers,
    caseNumberShift,
    homeColorCombo,
    middleShrink,
    animationSpeed: animationSpeed ?? ANIMATION_SPEED_DEFAULT,
    debugMode: debugMode ?? false,
    soundEnabled: soundEnabled ?? true,
    easyRoll: easyRoll ?? true,
    speedfast: speedfast ?? false,
    easyEntropy: easyEntropy ?? false,
    theme: themeId,
    playerStyles: parsePlayerStyles(playerStyles),
  }
}

function isGameState(value: unknown): value is GameState {
  if (!isRecord(value)) return false
  if (value.variantId !== 'regular') return false
  if (!Array.isArray(value.seats) || value.seats.length < 2 || value.seats.length > 4) {
    return false
  }
  if (!value.seats.every(isHomeSeat)) return false
  if (new Set(value.seats).size !== value.seats.length) return false

  const n = value.seats.length
  if (!Array.isArray(value.pieces) || value.pieces.length !== n) return false
  for (const playerPieces of value.pieces) {
    if (!Array.isArray(playerPieces) || playerPieces.length !== PIECES_PER_PLAYER) {
      return false
    }
    if (!playerPieces.every(isPiecePos)) return false
  }

  if (
    typeof value.currentPlayer !== 'number' ||
    !Number.isInteger(value.currentPlayer) ||
    value.currentPlayer < 0 ||
    value.currentPlayer >= n
  ) {
    return false
  }

  if (!Array.isArray(value.remainingDice)) return false
  if (!value.remainingDice.every((d) => typeof d === 'number' && Number.isInteger(d) && d >= 1)) {
    return false
  }

  if (value.lastRoll !== null && !isDiePair(value.lastRoll)) return false

  if (
    typeof value.consecutiveDoubles !== 'number' ||
    !Number.isInteger(value.consecutiveDoubles) ||
    value.consecutiveDoubles < 0
  ) {
    return false
  }

  if (typeof value.phase !== 'string' || !TURN_PHASES.has(value.phase as TurnPhase)) {
    return false
  }

  if (value.winner !== null) {
    if (
      typeof value.winner !== 'number' ||
      !Number.isInteger(value.winner) ||
      value.winner < 0 ||
      value.winner >= n
    ) {
      return false
    }
  }

  if (value.phase === 'won' && value.winner === null) return false
  if (value.phase !== 'won' && value.winner !== null) return false

  let endCondition: EndCondition
  if (value.endCondition === undefined) {
    endCondition = 'untilOneLeft'
  } else if (
    typeof value.endCondition === 'string' &&
    END_CONDITIONS.has(value.endCondition as EndCondition)
  ) {
    endCondition = value.endCondition as EndCondition
  } else {
    return false
  }

  let finishOrder: number[]
  if (value.finishOrder === undefined) {
    finishOrder =
      value.phase === 'won' && typeof value.winner === 'number'
        ? [value.winner]
        : []
  } else if (!Array.isArray(value.finishOrder)) {
    return false
  } else {
    finishOrder = value.finishOrder
    if (
      !finishOrder.every(
        (i) =>
          typeof i === 'number' &&
          Number.isInteger(i) &&
          i >= 0 &&
          i < n,
      )
    ) {
      return false
    }
    if (new Set(finishOrder).size !== finishOrder.length) return false
  }

  // Normalize migrated fields onto the object for callers.
  value.endCondition = endCondition
  value.finishOrder = finishOrder

  let blockadeBreakFrozenPieceIndices: number[]
  if (value.blockadeBreakFrozenPieceIndices === undefined) {
    blockadeBreakFrozenPieceIndices = []
  } else if (!Array.isArray(value.blockadeBreakFrozenPieceIndices)) {
    return false
  } else {
    blockadeBreakFrozenPieceIndices = value.blockadeBreakFrozenPieceIndices
    if (
      !blockadeBreakFrozenPieceIndices.every(
        (i) =>
          typeof i === 'number' &&
          Number.isInteger(i) &&
          i >= 0 &&
          i < PIECES_PER_PLAYER,
      )
    ) {
      return false
    }
  }
  value.blockadeBreakFrozenPieceIndices = blockadeBreakFrozenPieceIndices

  let easyEntropyStreak: number[]
  if (value.easyEntropyStreak === undefined) {
    easyEntropyStreak = Array.from({ length: n }, () => 0)
  } else if (!Array.isArray(value.easyEntropyStreak)) {
    return false
  } else {
    easyEntropyStreak = value.easyEntropyStreak
    if (
      easyEntropyStreak.length !== n ||
      !easyEntropyStreak.every(
        (s) => typeof s === 'number' && Number.isInteger(s) && s >= 0,
      )
    ) {
      return false
    }
  }
  value.easyEntropyStreak = easyEntropyStreak

  return true
}

function isPlayerLastRolls(
  value: unknown,
  expectedLength: number,
): value is ([number, number] | null)[] {
  if (!Array.isArray(value) || value.length !== expectedLength) return false
  return value.every((roll) => roll === null || isDiePair(roll))
}

function parseSession(raw: unknown): PersistedSession | null {
  if (!isRecord(raw) || raw.version !== SESSION_VERSION) return null
  const settings = parseBoardSettings(raw.settings)
  if (settings === null) return null
  if (raw.playerCount !== 2 && raw.playerCount !== 3 && raw.playerCount !== 4) {
    return null
  }

  const playUntilOneLeft =
    raw.playUntilOneLeft === undefined ? true : raw.playUntilOneLeft
  if (typeof playUntilOneLeft !== 'boolean') return null

  const game =
    raw.game === null ? null : isGameState(raw.game) ? raw.game : null
  if (raw.game !== null && game === null) return null

  if (game === null) {
    if (!Array.isArray(raw.playerLastRolls)) return null
    if (
      !raw.playerLastRolls.every((roll) => roll === null || isDiePair(roll))
    ) {
      return null
    }
  } else if (!isPlayerLastRolls(raw.playerLastRolls, game.seats.length)) {
    return null
  }

  const statsLength = game === null ? 0 : game.seats.length
  const matchStats = parseMatchStats(raw.matchStats, statsLength)
  if (matchStats === null) return null

  return {
    version: raw.version,
    settings,
    playerCount: raw.playerCount,
    playUntilOneLeft,
    game,
    playerLastRolls: game === null ? [] : raw.playerLastRolls,
    matchStats: game === null ? emptyMatchStats(0) : matchStats,
  }
}

/** Load persisted session from localStorage; null if missing or invalid. */
export function loadSession(): PersistedSession | null {
  try {
    const raw = localStorage.getItem(SESSION_STORAGE_KEY)
    if (raw === null) return null
    return parseSession(JSON.parse(raw) as unknown)
  } catch {
    return null
  }
}

/** Persist session; swallow storage errors so gameplay continues. */
export function saveSession(data: PersistedSession): void {
  try {
    localStorage.setItem(SESSION_STORAGE_KEY, JSON.stringify(data))
  } catch {
    // private mode / quota - ignore
  }
}
