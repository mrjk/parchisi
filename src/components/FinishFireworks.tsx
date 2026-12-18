import { useEffect, useMemo, useRef, type CSSProperties } from 'react'
import { PLAYER_COLORS, type PlayerColor } from '../game/constants'
import type { BoardPalette } from '../game/themes'
import { useBoardPalette } from './themeContext'
import { playSound } from '../game/sounds'

/** Delay between successive shots (multi-shot only). */
const SHOT_GAP_MS = 480
/** Visual lifetime of one burst. */
const BURST_MS = 2200
const SPARK_COUNT = 28
/** Offset from board center as % of the overlay (keeps bursts near the goal). */
const OFFSET_MIN_PCT = 6
const OFFSET_MAX_PCT = 22

/** Extra accents mixed into every burst (plus all seat colors). */
const ACCENT_COLORS = ['#fff7e8', '#ffd36b', '#ff8a5c', '#c4f0ff'] as const

function sparkPalette(primary: PlayerColor, colors: BoardPalette): string[] {
  const seats = PLAYER_COLORS.map((c) => colors[c])
  return [colors[primary], ...seats.filter((c) => c !== colors[primary]), ...ACCENT_COLORS]
}

function randomAroundCenter(): { leftPct: number; topPct: number } {
  const angle = Math.random() * Math.PI * 2
  const radius =
    OFFSET_MIN_PCT + Math.random() * (OFFSET_MAX_PCT - OFFSET_MIN_PCT)
  return {
    leftPct: 50 + Math.cos(angle) * radius,
    topPct: 50 + Math.sin(angle) * radius,
  }
}

function sequenceMs(shotCount: number): number {
  return SHOT_GAP_MS * Math.max(0, shotCount - 1) + BURST_MS
}

type Shot = {
  leftPct: number
  topPct: number
  delayMs: number
}

type Props = {
  color: PlayerColor
  /** 1 = single piece home; 3 = player finished their color. */
  shotCount?: number
  onDone: () => void
}

export default function FinishFireworks({
  color,
  shotCount = 1,
  onDone,
}: Props) {
  const onDoneRef = useRef(onDone)
  onDoneRef.current = onDone

  // Parent remounts via key; positions are fixed for this sequence.
  const shots = useMemo<Shot[]>(
    () =>
      Array.from({ length: shotCount }, (_, i) => {
        const pos = randomAroundCenter()
        return {
          leftPct: pos.leftPct,
          topPct: pos.topPct,
          delayMs: i * SHOT_GAP_MS,
        }
      }),
    [shotCount],
  )

  useEffect(() => {
    const soundTimers = shots.map((shot) =>
      window.setTimeout(() => playSound('firework'), shot.delayMs),
    )
    const doneTimer = window.setTimeout(
      () => onDoneRef.current(),
      sequenceMs(shotCount),
    )
    return () => {
      for (const t of soundTimers) window.clearTimeout(t)
      window.clearTimeout(doneTimer)
    }
  }, [shots, shotCount])

  const colors = useBoardPalette()
  const fill = colors[color]
  const palette = sparkPalette(color, colors)

  return (
    <div className="finish-fireworks" aria-hidden="true">
      {shots.map((shot, shotIndex) => (
        <span
          key={`shot-${shotIndex}`}
          className="finish-fireworks__shot"
          style={
            {
              left: `${shot.leftPct}%`,
              top: `${shot.topPct}%`,
              '--shot-delay': `${shot.delayMs}ms`,
            } as CSSProperties
          }
        >
          <span
            className="finish-fireworks__flash"
            style={{ background: fill, color: fill }}
          />
          {Array.from({ length: SPARK_COUNT }, (_, i) => (
            <span
              key={`${shotIndex}-${i}`}
              className="finish-fireworks__spark"
              style={
                {
                  '--spark-angle': `${(360 / SPARK_COUNT) * i + (i % 2) * 6}deg`,
                  '--spark-delay': `${(i % 8) * 28}ms`,
                  '--spark-hue': palette[i % palette.length],
                  '--spark-travel': `${6.2 + (i % 5) * 0.55}rem`,
                } as CSSProperties
              }
            />
          ))}
        </span>
      ))}
    </div>
  )
}
