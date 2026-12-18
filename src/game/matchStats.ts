import { START_SQUARES } from './boardLayout'
import { TRACK_LENGTH } from './constants'
import type { HomeSeat } from './homeSeats'
import { HOME_LENGTH, PIECES_PER_PLAYER } from './rules'
import type { PiecePos } from './types'

/** Max progress units for one piece (track + home corridor, finished = max). */
export const PIECE_PROGRESS_MAX = TRACK_LENGTH + HOME_LENGTH

/** Max progress units for one player (all pieces finished). */
export const PLAYER_PROGRESS_MAX = PIECES_PER_PLAYER * PIECE_PROGRESS_MAX

/** Need at least this many rolls before Balanced / Skewed labels. */
export const FAIRNESS_MIN_ROLLS = 12

/**
 * Chi-square critical value (df = 5, ~alpha 0.05). Above → Skewed.
 * Documented in the Stats panel info popover.
 */
export const FAIRNESS_CHI2_SKEW = 11.07

export type FaceCounts = [number, number, number, number, number, number]

export type PlayerMatchStats = {
  /** Captures this seat caused. */
  eaten: number
  /** Times this seat's pieces were captured by an opponent. */
  lost: number
  /** Times this seat's pieces returned to nest from a 3-doubles penalty. */
  nestReturns: number
  /** Counts for faces 1..6 (index 0 = face 1). */
  faceCounts: FaceCounts
  /** Counts for doubles of each face 1..6 (index 0 = 1-1 rolls). */
  doublesFaceCounts: FaceCounts
  /**
   * Ordered two-dice outcomes: index `(a - 1) * 6 + (b - 1)` (36 cells).
   * Lets the panel derive playable values (single die or sum) and sum curves.
   */
  pairCounts: number[]
  /** Number of two-dice rolls recorded. */
  rolls: number
  /** Rolls that were doubles. */
  doubles: number
}

/** Progress of every seat (0-100 %) at one moment of the match. */
export type ProgressSample = {
  /** Total rolls across all seats when sampled (x axis: rolls / players = turns). */
  rolls: number
  /** Progress % per seat (index = playerIndex). */
  progress: number[]
}

export type MatchEventKind = 'capture' | 'nestReturn' | 'finish'

/** Notable match moment, drawn as an icon on the end-of-game chart. */
export type MatchEvent = {
  kind: MatchEventKind
  /** Seat the event happened to (victim / penalized / finisher). */
  player: number
  /** Capturing seat (captures only). */
  by?: number
  /** Index of the timeline sample that shows the event's result. */
  sample: number
}

export type MatchStats = {
  players: PlayerMatchStats[]
  /** Wall-clock ms when the match started (`Date.now()`). */
  startedAt: number
  /** Progress history, one sample per change of any seat's progress. */
  timeline: ProgressSample[]
  events: MatchEvent[]
}

export type FairnessLabel = 'tooFew' | 'balanced' | 'skewed'

export type FairnessSummary = {
  label: FairnessLabel
  /** Chi-square on face counts; null when rolls === 0. */
  chiSquare: number | null
  /** Observed doubles rate 0..1; null when rolls === 0. */
  doublesRate: number | null
  /** Expected doubles rate for fair dice. */
  expectedDoublesRate: number
  /** Expected count per face for current sample. */
  expectedPerFace: number
}

export type MatchGlobalTotals = {
  eaten: number
  lost: number
  nestReturns: number
}

export type PlayerRankRow = {
  playerIndex: number
  rank: number
  progress: number
}

function emptyFaceCounts(): FaceCounts {
  return [0, 0, 0, 0, 0, 0]
}

export const PAIR_CELLS = 36

function emptyPairCounts(): number[] {
  return Array.from({ length: PAIR_CELLS }, () => 0)
}

function pairIndex(a: number, b: number): number {
  return (a - 1) * 6 + (b - 1)
}

export function emptyPlayerStats(): PlayerMatchStats {
  return {
    eaten: 0,
    lost: 0,
    nestReturns: 0,
    faceCounts: emptyFaceCounts(),
    doublesFaceCounts: emptyFaceCounts(),
    pairCounts: emptyPairCounts(),
    rolls: 0,
    doubles: 0,
  }
}

export function emptyMatchStats(playerCount: number): MatchStats {
  return {
    players: Array.from({ length: playerCount }, () => emptyPlayerStats()),
    startedAt: Date.now(),
    timeline: [],
    events: [],
  }
}

function clonePlayer(p: PlayerMatchStats): PlayerMatchStats {
  return {
    eaten: p.eaten,
    lost: p.lost,
    nestReturns: p.nestReturns,
    faceCounts: [...p.faceCounts] as FaceCounts,
    doublesFaceCounts: [...p.doublesFaceCounts] as FaceCounts,
    pairCounts: [...p.pairCounts],
    rolls: p.rolls,
    doubles: p.doubles,
  }
}

function withPlayer(
  stats: MatchStats,
  playerIndex: number,
  update: (p: PlayerMatchStats) => PlayerMatchStats,
): MatchStats {
  if (playerIndex < 0 || playerIndex >= stats.players.length) return stats
  const players = stats.players.map(clonePlayer)
  players[playerIndex] = update(players[playerIndex]!)
  return { ...stats, players }
}

/** Record one committed two-dice roll for a seat. */
export function recordRoll(
  stats: MatchStats,
  playerIndex: number,
  roll: [number, number],
): MatchStats {
  const [a, b] = roll
  if (a < 1 || a > 6 || b < 1 || b > 6) return stats
  return withPlayer(stats, playerIndex, (p) => {
    const faceCounts = [...p.faceCounts] as FaceCounts
    faceCounts[a - 1]! += 1
    faceCounts[b - 1]! += 1
    const doublesFaceCounts = [...p.doublesFaceCounts] as FaceCounts
    const isDoubles = a === b
    if (isDoubles) {
      doublesFaceCounts[a - 1]! += 1
    }
    const pairCounts = [...p.pairCounts]
    pairCounts[pairIndex(a, b)]! += 1
    return {
      ...p,
      faceCounts,
      doublesFaceCounts,
      pairCounts,
      rolls: p.rolls + 1,
      doubles: p.doubles + (isDoubles ? 1 : 0),
    }
  })
}

function withEvent(
  stats: MatchStats,
  event: Omit<MatchEvent, 'sample'>,
): MatchStats {
  // The next progress sample (taken after the move renders) shows the result.
  return {
    ...stats,
    events: [...stats.events, { ...event, sample: stats.timeline.length }],
  }
}

/** Record a capture: eater gains eaten, victim gains lost. */
export function recordCapture(
  stats: MatchStats,
  eaterIndex: number,
  victimIndex: number,
): MatchStats {
  let next = withPlayer(stats, eaterIndex, (p) => ({
    ...p,
    eaten: p.eaten + 1,
  }))
  next = withPlayer(next, victimIndex, (p) => ({
    ...p,
    lost: p.lost + 1,
  }))
  return withEvent(next, { kind: 'capture', player: victimIndex, by: eaterIndex })
}

/** Record one piece reaching the center (timeline event only). */
export function recordFinish(stats: MatchStats, playerIndex: number): MatchStats {
  if (playerIndex < 0 || playerIndex >= stats.players.length) return stats
  return withEvent(stats, { kind: 'finish', player: playerIndex })
}

/**
 * Append a progress sample when any seat's progress changed since the last
 * one (first call always samples). Seat count must match the stats.
 */
export function recordProgress(
  stats: MatchStats,
  seats: HomeSeat[],
  pieces: PiecePos[][],
): MatchStats {
  if (seats.length !== stats.players.length || seats.length === 0) return stats
  const progress = seats.map((_, i) => playerProgressPercent(seats, pieces, i))
  const last = stats.timeline[stats.timeline.length - 1]
  if (last && last.progress.every((v, i) => v === progress[i])) return stats
  const rolls = stats.players.reduce((sum, p) => sum + p.rolls, 0)
  return { ...stats, timeline: [...stats.timeline, { rolls, progress }] }
}

/** Record one piece sent to nest from a 3-doubles penalty. */
export function recordNestReturn(
  stats: MatchStats,
  playerIndex: number,
): MatchStats {
  const next = withPlayer(stats, playerIndex, (p) => ({
    ...p,
    nestReturns: p.nestReturns + 1,
  }))
  if (next === stats) return stats
  return withEvent(next, { kind: 'nestReturn', player: playerIndex })
}

/** Steps clockwise from seat start on the main track (0 at own start). */
export function trackProgressFromStart(
  seat: HomeSeat,
  trackIndex: number,
): number {
  const startIdx = START_SQUARES[seat] - 1
  return (trackIndex - startIdx + TRACK_LENGTH) % TRACK_LENGTH
}

/** Progress units for one piece (0 … PIECE_PROGRESS_MAX). */
export function pieceProgress(seat: HomeSeat, pos: PiecePos): number {
  switch (pos.kind) {
    case 'nest':
      return 0
    case 'track':
      return trackProgressFromStart(seat, pos.index)
    case 'home':
      return TRACK_LENGTH + pos.index
    case 'finished':
      return PIECE_PROGRESS_MAX
  }
}

export function playerProgressScore(
  seats: HomeSeat[],
  pieces: PiecePos[][],
  playerIndex: number,
): number {
  const seat = seats[playerIndex]
  const playerPieces = pieces[playerIndex]
  if (!seat || !playerPieces) return 0
  return playerPieces.reduce((sum, pos) => sum + pieceProgress(seat, pos), 0)
}

export function playerProgressPercent(
  seats: HomeSeat[],
  pieces: PiecePos[][],
  playerIndex: number,
): number {
  const score = playerProgressScore(seats, pieces, playerIndex)
  return Math.round((100 * score) / PLAYER_PROGRESS_MAX)
}

export function finishedCount(
  pieces: PiecePos[][],
  playerIndex: number,
): number {
  const playerPieces = pieces[playerIndex]
  if (!playerPieces) return 0
  return playerPieces.filter((p) => p.kind === 'finished').length
}

/**
 * Match turns: total rolls across seats, divided by player count
 * (one turn ≈ each seat rolling once).
 */
export function matchTurnsPlayed(stats: MatchStats): number {
  const n = stats.players.length
  if (n === 0) return 0
  const rolls = stats.players.reduce((sum, p) => sum + p.rolls, 0)
  return Math.floor(rolls / n)
}

export function matchGlobalTotals(stats: MatchStats): MatchGlobalTotals {
  return stats.players.reduce(
    (acc, p) => ({
      eaten: acc.eaten + p.eaten,
      lost: acc.lost + p.lost,
      nestReturns: acc.nestReturns + p.nestReturns,
    }),
    { eaten: 0, lost: 0, nestReturns: 0 },
  )
}

/** Rank seats by progress % (ties share place; next place skips). */
export function rankPlayersByProgress(
  seats: HomeSeat[],
  pieces: PiecePos[][],
): PlayerRankRow[] {
  const rows = seats.map((_, playerIndex) => ({
    playerIndex,
    progress: playerProgressPercent(seats, pieces, playerIndex),
  }))
  rows.sort((a, b) => {
    if (b.progress !== a.progress) return b.progress - a.progress
    return a.playerIndex - b.playerIndex
  })
  let rank = 1
  return rows.map((row, i) => {
    if (i > 0 && row.progress < rows[i - 1]!.progress) {
      rank = i + 1
    }
    return { ...row, rank }
  })
}

/** Format elapsed match time for the stats panel. */
export function formatPlayTime(elapsedMs: number): string {
  const totalSec = Math.max(0, Math.floor(elapsedMs / 1000))
  const hours = Math.floor(totalSec / 3600)
  const minutes = Math.floor((totalSec % 3600) / 60)
  const seconds = totalSec % 60
  if (hours > 0) {
    return `${hours}h ${String(minutes).padStart(2, '0')}m ${String(seconds).padStart(2, '0')}s`
  }
  if (minutes > 0) {
    return `${minutes}m ${String(seconds).padStart(2, '0')}s`
  }
  return `${seconds}s`
}

export function fairnessSummary(player: PlayerMatchStats): FairnessSummary {
  const expectedDoublesRate = 1 / 6
  if (player.rolls === 0) {
    return {
      label: 'tooFew',
      chiSquare: null,
      doublesRate: null,
      expectedDoublesRate,
      expectedPerFace: 0,
    }
  }

  const faceTotal = player.rolls * 2
  const expectedPerFace = faceTotal / 6
  let chiSquare = 0
  for (const obs of player.faceCounts) {
    const diff = obs - expectedPerFace
    chiSquare += (diff * diff) / expectedPerFace
  }

  const doublesRate = player.doubles / player.rolls
  let label: FairnessLabel = 'tooFew'
  if (player.rolls >= FAIRNESS_MIN_ROLLS) {
    label = chiSquare > FAIRNESS_CHI2_SKEW ? 'skewed' : 'balanced'
  }

  return {
    label,
    chiSquare,
    doublesRate,
    expectedDoublesRate,
    expectedPerFace,
  }
}

function isFaceCounts(value: unknown): value is FaceCounts {
  return (
    Array.isArray(value) &&
    value.length === 6 &&
    value.every(
      (n) => typeof n === 'number' && Number.isInteger(n) && n >= 0,
    )
  )
}

function isPairCounts(value: unknown): value is number[] {
  return (
    Array.isArray(value) &&
    value.length === PAIR_CELLS &&
    value.every(
      (n) => typeof n === 'number' && Number.isInteger(n) && n >= 0,
    )
  )
}

function isPlayerMatchStatsBase(value: unknown): value is Omit<
  PlayerMatchStats,
  'doublesFaceCounts' | 'lost' | 'pairCounts'
> & { doublesFaceCounts?: FaceCounts; lost?: number; pairCounts?: number[] } {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) {
    return false
  }
  const v = value as Record<string, unknown>
  return (
    typeof v.eaten === 'number' &&
    Number.isInteger(v.eaten) &&
    v.eaten >= 0 &&
    (v.lost === undefined ||
      (typeof v.lost === 'number' &&
        Number.isInteger(v.lost) &&
        v.lost >= 0)) &&
    typeof v.nestReturns === 'number' &&
    Number.isInteger(v.nestReturns) &&
    v.nestReturns >= 0 &&
    isFaceCounts(v.faceCounts) &&
    (v.doublesFaceCounts === undefined || isFaceCounts(v.doublesFaceCounts)) &&
    (v.pairCounts === undefined || isPairCounts(v.pairCounts)) &&
    typeof v.rolls === 'number' &&
    Number.isInteger(v.rolls) &&
    v.rolls >= 0 &&
    typeof v.doubles === 'number' &&
    Number.isInteger(v.doubles) &&
    v.doubles >= 0 &&
    v.doubles <= v.rolls
  )
}

function isSeatIndex(v: unknown, count: number): v is number {
  return typeof v === 'number' && Number.isInteger(v) && v >= 0 && v < count
}

/** Lenient: bad or missing history drops to empty, never rejects the session. */
function parseTimeline(value: unknown, count: number): ProgressSample[] {
  if (!Array.isArray(value)) return []
  const ok = value.every(
    (s) =>
      typeof s === 'object' &&
      s !== null &&
      typeof s.rolls === 'number' &&
      Array.isArray(s.progress) &&
      s.progress.length === count &&
      s.progress.every((n: unknown) => typeof n === 'number' && Number.isFinite(n)),
  )
  if (!ok) return []
  return value.map((s) => ({ rolls: s.rolls, progress: [...s.progress] }))
}

function parseEvents(value: unknown, count: number): MatchEvent[] {
  if (!Array.isArray(value)) return []
  const kinds: MatchEventKind[] = ['capture', 'nestReturn', 'finish']
  return value
    .filter(
      (e) =>
        typeof e === 'object' &&
        e !== null &&
        kinds.includes(e.kind) &&
        isSeatIndex(e.player, count) &&
        (e.by === undefined || isSeatIndex(e.by, count)) &&
        typeof e.sample === 'number' &&
        Number.isInteger(e.sample) &&
        e.sample >= 0,
    )
    .map((e) => ({
      kind: e.kind,
      player: e.player,
      ...(e.by !== undefined ? { by: e.by } : {}),
      sample: e.sample,
    }))
}

/**
 * Parse persisted match stats. Null if invalid.
 * When value is missing/undefined, returns empty stats for expectedLength.
 */
export function parseMatchStats(
  value: unknown,
  expectedLength: number,
): MatchStats | null {
  if (value === undefined || value === null) {
    return emptyMatchStats(expectedLength)
  }
  if (typeof value !== 'object' || Array.isArray(value)) return null
  const players = (value as Record<string, unknown>).players
  if (!Array.isArray(players) || players.length !== expectedLength) return null
  if (!players.every(isPlayerMatchStatsBase)) return null
  const raw = value as Record<string, unknown>
  const startedAt =
    typeof raw.startedAt === 'number' &&
    Number.isFinite(raw.startedAt) &&
    raw.startedAt > 0
      ? raw.startedAt
      : Date.now()
  return {
    startedAt,
    timeline: parseTimeline(raw.timeline, expectedLength),
    events: parseEvents(raw.events, expectedLength),
    players: players.map((p) => ({
      eaten: p.eaten,
      lost: p.lost ?? 0,
      nestReturns: p.nestReturns,
      faceCounts: [...p.faceCounts] as FaceCounts,
      doublesFaceCounts: p.doublesFaceCounts
        ? ([...p.doublesFaceCounts] as FaceCounts)
        : emptyFaceCounts(),
      pairCounts: p.pairCounts ? [...p.pairCounts] : emptyPairCounts(),
      rolls: p.rolls,
      doubles: p.doubles,
    })),
  }
}

/**
 * How a roll is read for the value distribution chart.
 * - `playable`: a value is reachable if one die shows it or both dice sum to it
 *   (e.g. 5 ← single 5, 1+4, 2+3). Each value counts at most once per roll.
 * - `sum`: only the total of both dice (classic 2..12 curve).
 */
export type DiceValueMode = 'playable' | 'sum'

export const DICE_VALUE_MIN: Record<DiceValueMode, number> = {
  playable: 1,
  sum: 2,
}
export const DICE_VALUE_MAX = 12

/** Values a single (a, b) roll makes available in the given mode. */
export function rollValues(
  a: number,
  b: number,
  mode: DiceValueMode,
): number[] {
  if (mode === 'sum') return [a + b]
  return [...new Set([a, b, a + b])]
}

export type DiceValueRow = {
  value: number
  /** Rolls where this value was available. */
  count: number
  /** Observed share of rolls, 0..1 (0 when no rolls). */
  observed: number
  /** Fair-dice probability, 0..1. */
  expected: number
  /** Ways out of 36 for fair dice. */
  ways: number
}

/** Observed vs fair-dice distribution of values for one player. */
export function diceValueDistribution(
  player: PlayerMatchStats,
  mode: DiceValueMode,
): DiceValueRow[] {
  const min = DICE_VALUE_MIN[mode]
  const size = DICE_VALUE_MAX - min + 1
  const counts = Array.from({ length: size }, () => 0)
  const ways = Array.from({ length: size }, () => 0)
  // Pair total (not `rolls`): sessions saved before pairCounts existed have rolls without pairs.
  const total = player.pairCounts.reduce((sum, n) => sum + n, 0)
  for (let a = 1; a <= 6; a++) {
    for (let b = 1; b <= 6; b++) {
      const n = player.pairCounts[pairIndex(a, b)] ?? 0
      for (const v of rollValues(a, b, mode)) {
        ways[v - min]! += 1
        counts[v - min]! += n
      }
    }
  }
  return counts.map((count, i) => ({
    value: i + min,
    count,
    observed: total > 0 ? count / total : 0,
    expected: ways[i]! / PAIR_CELLS,
    ways: ways[i]!,
  }))
}

/** Need this many rolls before a seat can get the unluckiest medal. */
export const LUCK_MIN_ROLLS = 6

/** Mean and variance of the total of two fair d6. */
const ROLL_TOTAL_MEAN = 7
const ROLL_TOTAL_VARIANCE = 35 / 6

export type MedalKind = 'topEater' | 'mostEaten' | 'unluckiest'

export type Medal = {
  kind: MedalKind
  /** Winners (ties share the medal). */
  players: number[]
  /**
   * topEater: captures made; mostEaten: pieces lost;
   * unluckiest: average two-dice total per roll (fair dice: 7).
   */
  value: number
}

/**
 * Dice luck of one seat as a z-score of its summed roll totals vs fair dice:
 * 0 = average, negative = lower rolls than expected. Null below LUCK_MIN_ROLLS.
 */
export function diceLuckScore(player: PlayerMatchStats): number | null {
  if (player.rolls < LUCK_MIN_ROLLS) return null
  const pips = player.faceCounts.reduce((sum, n, i) => sum + n * (i + 1), 0)
  const expected = ROLL_TOTAL_MEAN * player.rolls
  return (pips - expected) / Math.sqrt(ROLL_TOTAL_VARIANCE * player.rolls)
}

function topBy(
  players: PlayerMatchStats[],
  score: (p: PlayerMatchStats) => number,
): number[] {
  const best = Math.max(...players.map(score))
  if (!(best > 0)) return []
  return players.flatMap((p, i) => (score(p) === best ? [i] : []))
}

/**
 * End-of-match medals. Each is omitted when nobody qualifies (no capture yet,
 * or nobody rolled below average); ties share the medal.
 * Unluckiest = lowest dice luck score (below average only); a tie is broken
 * by more 3-doubles nest returns.
 */
export function matchMedals(stats: MatchStats): Medal[] {
  const { players } = stats
  const medals: Medal[] = []

  const eaters = topBy(players, (p) => p.eaten)
  if (eaters.length) {
    medals.push({ kind: 'topEater', players: eaters, value: players[eaters[0]!]!.eaten })
  }
  const eaten = topBy(players, (p) => p.lost)
  if (eaten.length) {
    medals.push({ kind: 'mostEaten', players: eaten, value: players[eaten[0]!]!.lost })
  }

  const luck = players.map((p, i) => ({ i, z: diceLuckScore(p), returns: p.nestReturns }))
    .filter((r): r is { i: number; z: number; returns: number } => r.z !== null && r.z < 0)
  if (luck.length) {
    const EPS = 1e-9
    const minZ = Math.min(...luck.map((r) => r.z))
    let tied = luck.filter((r) => r.z - minZ < EPS)
    const maxReturns = Math.max(...tied.map((r) => r.returns))
    tied = tied.filter((r) => r.returns === maxReturns)
    const p = players[tied[0]!.i]!
    const pips = p.faceCounts.reduce((sum, n, k) => sum + n * (k + 1), 0)
    medals.push({
      kind: 'unluckiest',
      players: tied.map((r) => r.i),
      value: pips / p.rolls,
    })
  }
  return medals
}
