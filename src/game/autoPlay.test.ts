import { describe, expect, it } from 'vitest'
import { autoPlayToEnd } from './autoPlay'
import { emptyMatchStats } from './matchStats'
import { seatsForPlayerCount } from './pieceLayout'
import { getRules } from './rules'

/** Deterministic PRNG (mulberry32) so failures are reproducible. */
function seeded(seed: number): () => number {
  let a = seed >>> 0
  return () => {
    a = (a + 0x6d2b79f5) >>> 0
    let t = a
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

const rules = getRules('regular')

describe('autoPlayToEnd', () => {
  for (const count of [2, 3, 4] as const) {
    for (const endCondition of ['firstWins', 'untilOneLeft'] as const) {
      it(`finishes a ${count}-player ${endCondition} match`, () => {
        for (let seed = 1; seed <= 5; seed++) {
          const seats = seatsForPlayerCount(count)
          const start = rules.createInitialState(seats, endCondition)
          const result = autoPlayToEnd(
            start,
            emptyMatchStats(seats.length),
            [],
            seeded(seed * 97 + count),
          )
          expect(result.finished).toBe(true)
          expect(result.game.phase).toBe('won')
          expect(result.game.winner).not.toBeNull()
          if (endCondition === 'untilOneLeft') {
            expect(result.game.finishOrder).toHaveLength(count)
          }
          const rolls = result.matchStats.players.reduce(
            (n, p) => n + p.rolls,
            0,
          )
          expect(rolls).toBeGreaterThan(0)
          expect(result.playerLastRolls).toHaveLength(count)
        }
      })
    }
  }
})
