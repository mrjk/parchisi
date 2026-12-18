/** @vitest-environment node */
import { describe, expect, it } from 'vitest'
import { START_SQUARES } from './boardLayout'
import { TRACK_LENGTH } from './constants'
import {
  diceValueDistribution,
  diceLuckScore,
  emptyMatchStats,
  LUCK_MIN_ROLLS,
  matchMedals,
  FAIRNESS_CHI2_SKEW,
  FAIRNESS_MIN_ROLLS,
  fairnessSummary,
  finishedCount,
  formatPlayTime,
  matchGlobalTotals,
  matchTurnsPlayed,
  parseMatchStats,
  pieceProgress,
  PIECE_PROGRESS_MAX,
  PLAYER_PROGRESS_MAX,
  playerProgressPercent,
  playerProgressScore,
  rankPlayersByProgress,
  recordCapture,
  recordFinish,
  recordNestReturn,
  recordProgress,
  recordRoll,
  trackProgressFromStart,
} from './matchStats'
import { HOME_LENGTH } from './rules'

describe('matchStats progress', () => {
  it('scores nest / start / mid-track / home / finished', () => {
    const seat = 'se' as const
    expect(pieceProgress(seat, { kind: 'nest' })).toBe(0)
    expect(
      pieceProgress(seat, { kind: 'track', index: START_SQUARES.se - 1 }),
    ).toBe(0)
    expect(
      pieceProgress(seat, {
        kind: 'track',
        index: (START_SQUARES.se - 1 + 10) % TRACK_LENGTH,
      }),
    ).toBe(10)
    expect(pieceProgress(seat, { kind: 'home', index: 0 })).toBe(TRACK_LENGTH)
    expect(pieceProgress(seat, { kind: 'home', index: HOME_LENGTH - 1 })).toBe(
      TRACK_LENGTH + HOME_LENGTH - 1,
    )
    expect(pieceProgress(seat, { kind: 'finished' })).toBe(PIECE_PROGRESS_MAX)
  })

  it('sums player progress and percent', () => {
    const seats = ['se', 'nw'] as const
    const pieces = [
      [
        { kind: 'finished' as const },
        { kind: 'finished' as const },
        { kind: 'finished' as const },
        { kind: 'finished' as const },
      ],
      [
        { kind: 'nest' as const },
        { kind: 'nest' as const },
        { kind: 'nest' as const },
        { kind: 'nest' as const },
      ],
    ]
    expect(playerProgressScore([...seats], pieces, 0)).toBe(PLAYER_PROGRESS_MAX)
    expect(playerProgressPercent([...seats], pieces, 0)).toBe(100)
    expect(playerProgressPercent([...seats], pieces, 1)).toBe(0)
    expect(finishedCount(pieces, 0)).toBe(4)
    expect(finishedCount(pieces, 1)).toBe(0)
  })

  it('trackProgressFromStart wraps clockwise from start', () => {
    const start = START_SQUARES.nw - 1
    expect(trackProgressFromStart('nw', start)).toBe(0)
    expect(trackProgressFromStart('nw', (start + 5) % TRACK_LENGTH)).toBe(5)
  })
})

describe('matchStats record helpers', () => {
  it('records rolls, captures, and nest returns', () => {
    let stats = emptyMatchStats(2)
    stats = recordRoll(stats, 0, [5, 5])
    expect(stats.players[0]!.rolls).toBe(1)
    expect(stats.players[0]!.doubles).toBe(1)
    expect(stats.players[0]!.faceCounts[4]).toBe(2)
    expect(stats.players[0]!.doublesFaceCounts[4]).toBe(1)
    expect(stats.players[0]!.doublesFaceCounts[0]).toBe(0)

    stats = recordRoll(stats, 0, [1, 2])
    expect(stats.players[0]!.doublesFaceCounts[4]).toBe(1)
    expect(stats.players[0]!.doubles).toBe(1)

    stats = recordCapture(stats, 0, 1)
    expect(stats.players[0]!.eaten).toBe(1)
    expect(stats.players[1]!.lost).toBe(1)
    expect(stats.players[1]!.nestReturns).toBe(0)

    stats = recordNestReturn(stats, 1)
    expect(stats.players[1]!.nestReturns).toBe(1)
    expect(stats.players[1]!.lost).toBe(1)
  })

  it('ignores invalid roll faces', () => {
    const stats = recordRoll(emptyMatchStats(1), 0, [0, 7])
    expect(stats.players[0]!.rolls).toBe(0)
  })
})

describe('matchStats fairness', () => {
  it('labels empty / few rolls as tooFew', () => {
    expect(fairnessSummary(emptyMatchStats(1).players[0]!).label).toBe('tooFew')
    let stats = emptyMatchStats(1)
    for (let i = 0; i < FAIRNESS_MIN_ROLLS - 1; i++) {
      stats = recordRoll(stats, 0, [1, 2])
    }
    expect(fairnessSummary(stats.players[0]!).label).toBe('tooFew')
  })

  it('labels uniform sample as balanced once enough rolls', () => {
    let stats = emptyMatchStats(1)
    // 12 rolls covering faces evenly: (1,2)(3,4)(5,6) × 4
    for (let i = 0; i < 4; i++) {
      stats = recordRoll(stats, 0, [1, 2])
      stats = recordRoll(stats, 0, [3, 4])
      stats = recordRoll(stats, 0, [5, 6])
    }
    const summary = fairnessSummary(stats.players[0]!)
    expect(stats.players[0]!.rolls).toBe(FAIRNESS_MIN_ROLLS)
    expect(summary.chiSquare).toBe(0)
    expect(summary.label).toBe('balanced')
  })

  it('labels obvious skew as skewed', () => {
    let stats = emptyMatchStats(1)
    for (let i = 0; i < FAIRNESS_MIN_ROLLS; i++) {
      stats = recordRoll(stats, 0, [6, 6])
    }
    const summary = fairnessSummary(stats.players[0]!)
    expect(summary.chiSquare).toBeGreaterThan(FAIRNESS_CHI2_SKEW)
    expect(summary.label).toBe('skewed')
  })
})

describe('parseMatchStats', () => {
  it('defaults when missing and round-trips valid data', () => {
    const parsedEmpty = parseMatchStats(undefined, 3)
    expect(parsedEmpty).not.toBeNull()
    expect(parsedEmpty!.players).toEqual(emptyMatchStats(3).players)
    expect(typeof parsedEmpty!.startedAt).toBe('number')
    const stats = recordCapture(emptyMatchStats(2), 0, 1)
    expect(parseMatchStats(stats, 2)).toEqual(stats)
    expect(parseMatchStats({ players: [] }, 2)).toBeNull()
  })

  it('fills doublesFaceCounts and lost when absent from older sessions', () => {
    const legacy = {
      players: [
        {
          eaten: 0,
          nestReturns: 0,
          faceCounts: [0, 0, 0, 0, 2, 0],
          rolls: 1,
          doubles: 1,
        },
      ],
    }
    const parsed = parseMatchStats(legacy, 1)
    expect(parsed).not.toBeNull()
    expect(parsed!.players[0]!.doublesFaceCounts).toEqual([0, 0, 0, 0, 0, 0])
    expect(parsed!.players[0]!.lost).toBe(0)
    expect(typeof parsed!.startedAt).toBe('number')
  })
})

describe('match overview helpers', () => {
  it('divides turns by player count and sums global totals', () => {
    let stats = emptyMatchStats(2)
    stats = recordRoll(stats, 0, [2, 6])
    stats = recordRoll(stats, 1, [3, 3])
    stats = recordCapture(stats, 0, 1)
    stats = recordNestReturn(stats, 1)
    expect(matchTurnsPlayed(stats)).toBe(1)
    stats = recordRoll(stats, 0, [1, 4])
    expect(matchTurnsPlayed(stats)).toBe(1)
    stats = recordRoll(stats, 1, [5, 5])
    expect(matchTurnsPlayed(stats)).toBe(2)
    expect(matchGlobalTotals(stats)).toEqual({
      eaten: 1,
      lost: 1,
      nestReturns: 1,
    })
  })

  it('preserves startedAt across record helpers', () => {
    const stats = emptyMatchStats(1)
    const startedAt = stats.startedAt
    const next = recordRoll(stats, 0, [1, 2])
    expect(next.startedAt).toBe(startedAt)
  })

  it('formats play time', () => {
    expect(formatPlayTime(5_000)).toBe('5s')
    expect(formatPlayTime(65_000)).toBe('1m 05s')
    expect(formatPlayTime(3_665_000)).toBe('1h 01m 05s')
  })

  it('ranks players by progress with ties', () => {
    const seats = ['se', 'nw'] as const
    const pieces = [
      [
        { kind: 'finished' as const },
        { kind: 'finished' as const },
        { kind: 'finished' as const },
        { kind: 'finished' as const },
      ],
      [
        { kind: 'finished' as const },
        { kind: 'finished' as const },
        { kind: 'finished' as const },
        { kind: 'finished' as const },
      ],
    ]
    const ranks = rankPlayersByProgress([...seats], pieces)
    expect(ranks[0]!.rank).toBe(1)
    expect(ranks[1]!.rank).toBe(1)
    expect(ranks[0]!.progress).toBe(100)
  })
})

describe('diceValueDistribution', () => {
  it('fair-dice playable probabilities (die or sum)', () => {
    const rows = diceValueDistribution(emptyMatchStats(1).players[0]!, 'playable')
    expect(rows.map((r) => r.value)).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12])
    // 5: eleven rolls show a 5, plus 1+4, 4+1, 2+3, 3+2 → 15/36
    expect(rows.map((r) => r.ways)).toEqual([11, 12, 13, 14, 15, 16, 6, 5, 4, 3, 2, 1])
    expect(rows.every((r) => r.observed === 0)).toBe(true)
  })

  it('fair-dice sum curve is the 2..12 triangle', () => {
    const rows = diceValueDistribution(emptyMatchStats(1).players[0]!, 'sum')
    expect(rows.map((r) => r.ways)).toEqual([1, 2, 3, 4, 5, 6, 5, 4, 3, 2, 1])
    expect(rows.reduce((s, r) => s + r.expected, 0)).toBeCloseTo(1)
  })

  it('counts each playable value once per roll', () => {
    let stats = emptyMatchStats(1)
    stats = recordRoll(stats, 0, [1, 4]) // 1, 4, 5
    stats = recordRoll(stats, 0, [5, 5]) // 5, 10
    stats = recordRoll(stats, 0, [2, 2]) // 2, 4
    const rows = diceValueDistribution(stats.players[0]!, 'playable')
    const byValue = (v: number) => rows.find((r) => r.value === v)!
    expect(byValue(5).count).toBe(2)
    expect(byValue(4).count).toBe(2)
    expect(byValue(10).count).toBe(1)
    expect(byValue(5).observed).toBeCloseTo(2 / 3)
    const sums = diceValueDistribution(stats.players[0]!, 'sum')
    expect(sums.find((r) => r.value === 5)!.count).toBe(1)
  })

  it('fills pairCounts for legacy sessions', () => {
    const parsed = parseMatchStats(
      {
        players: [
          { eaten: 0, nestReturns: 0, faceCounts: [0, 0, 0, 0, 2, 0], rolls: 1, doubles: 1 },
        ],
      },
      1,
    )
    expect(parsed!.players[0]!.pairCounts).toHaveLength(36)
    expect(diceValueDistribution(parsed!.players[0]!, 'playable')[4]!.observed).toBe(0)
  })
})

describe('match timeline', () => {
  const seats = ['se', 'nw'] as const
  const nest = { kind: 'nest' as const }
  const allNest = [nest, nest, nest, nest]

  it('samples progress only when it changes and tags events with the next sample', () => {
    let stats = emptyMatchStats(2)
    stats = recordProgress(stats, [...seats], [allNest, allNest])
    stats = recordProgress(stats, [...seats], [allNest, allNest])
    expect(stats.timeline).toHaveLength(1)

    stats = recordRoll(stats, 0, [5, 3])
    const moved = [
      [{ kind: 'track' as const, index: (START_SQUARES.se - 1 + 10) % TRACK_LENGTH }, nest, nest, nest],
      allNest,
    ]
    stats = recordProgress(stats, [...seats], moved)
    expect(stats.timeline).toHaveLength(2)
    expect(stats.timeline[1]!.rolls).toBe(1)
    expect(stats.timeline[1]!.progress[0]).toBeGreaterThan(0)

    stats = recordCapture(stats, 1, 0)
    stats = recordNestReturn(stats, 1)
    stats = recordFinish(stats, 1)
    expect(stats.events.map((e) => [e.kind, e.player, e.by, e.sample])).toEqual([
      ['capture', 0, 1, 2],
      ['nestReturn', 1, undefined, 2],
      ['finish', 1, undefined, 2],
    ])
  })

  it('round-trips timeline and drops malformed history without rejecting', () => {
    let stats = emptyMatchStats(2)
    stats = recordProgress(stats, [...seats], [allNest, allNest])
    stats = recordCapture(stats, 0, 1)
    expect(parseMatchStats(stats, 2)).toEqual(stats)
    const broken = { ...stats, timeline: [{ rolls: 0, progress: [1] }], events: [{ kind: 'boom' }] }
    const parsed = parseMatchStats(broken, 2)!
    expect(parsed.timeline).toEqual([])
    expect(parsed.events).toEqual([])
  })
})

describe('matchMedals', () => {
  it('awards top eater / most eaten (ties share) and skips zero counts', () => {
    let stats = emptyMatchStats(3)
    expect(matchMedals(stats)).toEqual([])
    stats = recordCapture(stats, 0, 1)
    stats = recordCapture(stats, 0, 2)
    stats = recordCapture(stats, 2, 1)
    stats = recordCapture(stats, 1, 2)
    const medals = matchMedals(stats)
    expect(medals).toEqual([
      { kind: 'topEater', players: [0], value: 2 },
      { kind: 'mostEaten', players: [1, 2], value: 2 },
    ])
  })

  it('unluckiest = lowest dice totals below average, needs enough rolls', () => {
    let stats = emptyMatchStats(3)
    for (let i = 0; i < LUCK_MIN_ROLLS; i++) {
      stats = recordRoll(stats, 0, [6, 5])
      stats = recordRoll(stats, 1, [1, 2])
      stats = recordRoll(stats, 2, [3, 3])
    }
    const unlucky = matchMedals(stats).find((m) => m.kind === 'unluckiest')!
    expect(unlucky.players).toEqual([1])
    expect(unlucky.value).toBe(3)
    expect(diceLuckScore(stats.players[0]!)).toBeGreaterThan(0)
    expect(diceLuckScore(emptyMatchStats(1).players[0]!)).toBeNull()
  })

  it('breaks an unluckiest tie with 3-doubles returns', () => {
    let stats = emptyMatchStats(2)
    for (let i = 0; i < LUCK_MIN_ROLLS; i++) {
      stats = recordRoll(stats, 0, [1, 2])
      stats = recordRoll(stats, 1, [2, 1])
    }
    stats = recordNestReturn(stats, 1)
    expect(matchMedals(stats).find((m) => m.kind === 'unluckiest')!.players).toEqual([1])
  })
})
