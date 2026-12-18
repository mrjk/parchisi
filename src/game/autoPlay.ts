import {
  recordCapture,
  recordFinish,
  recordNestReturn,
  recordProgress,
  recordRoll,
  type MatchStats,
} from './matchStats'
import {
  applyDoublesPenalty,
  forcedBlockadeBreakMove,
  forcedNestExitMove,
  getRules,
  isDoublesPenaltyPending,
} from './rules'
import type { GameState, LegalMove } from './types'

/**
 * Dev-only auto-play: drive the engine with no human input, sounds or
 * effects (instant `autoPlayToEnd`, or `autoPlayStep` per tick for watch mode). Uses the same forced-move order as App
 * (blockade break, then nest exit), then a simple greedy pick.
 */

const rules = getRules('regular')

/** Hard stop so a rules bug can never hang the tab. */
export const AUTO_PLAY_MAX_STEPS = 50_000

export type AutoPlayResult = {
  game: GameState
  matchStats: MatchStats
  playerLastRolls: ([number, number] | null)[]
  steps: number
  /** False when the step cap was hit before the match ended. */
  finished: boolean
}

function countNest(state: GameState, playerIndex: number): number {
  return state.pieces[playerIndex]!.filter((p) => p.kind === 'nest').length
}

/** Greedy: finish > capture > enter home corridor > random. */
export function pickAutoMove(
  state: GameState,
  random: () => number = Math.random,
): LegalMove | null {
  const forced = forcedBlockadeBreakMove(state) ?? forcedNestExitMove(state)
  if (forced) return forced
  const legal = rules.listLegalMoves(state)
  if (legal.length === 0) return null
  const score = (m: LegalMove) =>
    (m.to.kind === 'finished' ? 4 : 0) +
    (m.captures ? 2 : 0) +
    (m.to.kind === 'home' ? 1 : 0)
  const best = Math.max(...legal.map(score))
  const top = legal.filter((m) => score(m) === best)
  return top[Math.floor(random() * top.length)] ?? top[0]!
}

export type AutoPlayState = {
  game: GameState
  matchStats: MatchStats
  playerLastRolls: ([number, number] | null)[]
}

/**
 * One engine step (penalty, roll, or one move) with stats recorded.
 * Returns null when the match is over or the engine is stuck.
 */
export function autoPlayStep(
  state: AutoPlayState,
  random: () => number = Math.random,
): AutoPlayState | null {
  const { game } = state
  if (game.phase === 'won') return null
  let matchStats = state.matchStats

  if (isDoublesPenaltyPending(game)) {
    const playerIndex = game.currentPlayer
    const nestBefore = countNest(game, playerIndex)
    const next = applyDoublesPenalty(game)
    if (countNest(next, playerIndex) > nestBefore) {
      matchStats = recordNestReturn(matchStats, playerIndex)
    }
    matchStats = recordProgress(matchStats, next.seats, next.pieces)
    return { ...state, game: next, matchStats }
  }

  if (game.phase === 'rolling') {
    const playerIndex = game.currentPlayer
    const rollDie = () => 1 + Math.floor(random() * 6)
    const next = rules.rollDice(game, [rollDie(), rollDie()])
    let playerLastRolls = state.playerLastRolls
    if (next.lastRoll) {
      matchStats = recordRoll(matchStats, playerIndex, next.lastRoll)
      playerLastRolls = [...playerLastRolls]
      playerLastRolls[playerIndex] = next.lastRoll
    }
    return { game: next, matchStats, playerLastRolls }
  }

  const move = pickAutoMove(game, random)
  if (!move) return null // engine should never leave 'moving' with no legal move
  if (move.captures) {
    matchStats = recordCapture(
      matchStats,
      move.playerIndex,
      move.captures.playerIndex,
    )
  }
  if (move.to.kind === 'finished') {
    matchStats = recordFinish(matchStats, move.playerIndex)
  }
  const next = rules.applyMove(game, move)
  // Same sampling as live play so the end-of-game chart has the full history.
  matchStats = recordProgress(matchStats, next.seats, next.pieces)
  return { ...state, game: next, matchStats }
}

/** Play from `start` until `phase === 'won'` (or the step cap). */
export function autoPlayToEnd(
  start: GameState,
  stats: MatchStats,
  lastRolls: ([number, number] | null)[],
  random: () => number = Math.random,
): AutoPlayResult {
  let state: AutoPlayState = {
    game: start,
    matchStats: stats,
    playerLastRolls: start.seats.map((_, i) => lastRolls[i] ?? null),
  }
  let steps = 0
  while (steps < AUTO_PLAY_MAX_STEPS) {
    const next = autoPlayStep(state, random)
    if (!next) break
    state = next
    steps += 1
  }
  return { ...state, steps, finished: state.game.phase === 'won' }
}
