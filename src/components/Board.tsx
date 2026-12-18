import { useEffect, useLayoutEffect, useRef, useState, type KeyboardEvent as ReactKeyboardEvent } from 'react'
import type { PlayerColor } from '../game/constants'
import type { PieceIcon } from '../game/playerStyles'
import {
  NEST_ORIGINS,
  VISUAL_SIZE,
  VISUAL_THIRD,
  pointInNestYard,
} from '../game/boardLayout'
import {
  ANIMATION_SPEED_DEFAULT,
  type CaseNumberMode,
} from '../game/boardSettings'
import { seatColorsForCombo, type HomeSeat } from '../game/homeSeats'
import {
  PIECE_R,
  PIECE_HIT_R,
  PIECE_HIT_R_EASY,
  CASE_SIZE,
  occupancyKey,
  pieceCenter,
} from '../game/pieceLayout'
import { sortPlayableVisual, nextPlayableInDirection } from '../game/playableOrder'
import { isBonusValue, pathCells } from '../game/rules'
import type { GameState, LegalMove, PiecePos } from '../game/types'
import { CaptureBurstHost, type CaptureBurstHandle } from './CaptureBurst'
import StaticBoard from './StaticBoard'
import PieceIconShape from './PieceIconShape'
import { useBoardPalette } from './themeContext'
import { pieceKey, usePieceMotion, type PieceVisual } from './usePieceMotion'

function formatMoveValue(value: number): string {
  return isBonusValue(value) ? `+${value}` : String(value)
}

function capitalizeColor(color: PlayerColor): string {
  return color.charAt(0).toUpperCase() + color.slice(1)
}

function pieceAriaLabel(
  colorName: string,
  pieceIndex: number,
  dieLabel: readonly number[] | undefined,
): string {
  const base = `${colorName} piece ${pieceIndex + 1}`
  if (!dieLabel || dieLabel.length === 0) return base
  return `${base}, ${dieLabel.map(formatMoveValue).join(', ')}`
}

const FRAME_PAD = 0.04
const VIEW = VISUAL_SIZE + FRAME_PAD * 2
const PIECE_STROKE_W = PIECE_R * 0.22
/** Outer edge of the token (fill radius + half stroke). */
const PIECE_OUTER_R = PIECE_R + PIECE_STROKE_W / 2
/** Bright ring drawn around the selected / keyboard-active piece. */
const SELECTED_RING_R = PIECE_OUTER_R + PIECE_R * 0.42
/** Playable/selected glow extent; fades from rim to transparent. */
const HIGHLIGHT_R = PIECE_R * 1.85
/** Leave a thin gap between the token rim and the glow. */
const HIGHLIGHT_GAP = PIECE_R * 0.12
/** Fraction of glow radius where the colored ring begins (after the gap). */
const HIGHLIGHT_INNER = (PIECE_OUTER_R + HIGHLIGHT_GAP) / HIGHLIGHT_R

function pieceGlowStops(color: string) {
  return (
    <>
      <stop offset={0} stopColor={color} stopOpacity={0} />
      <stop offset={HIGHLIGHT_INNER} stopColor={color} stopOpacity={0} />
      <stop offset={HIGHLIGHT_INNER} stopColor={color} stopOpacity={0.95} />
      <stop offset={1} stopColor={color} stopOpacity={0} />
    </>
  )
}
const POPOVER_VIEW_PAD = 8
const POPOVER_COVER_WEIGHT = 800
const POPOVER_SIDES = ['top', 'bottom', 'right', 'left'] as const

type PopoverSide = (typeof POPOVER_SIDES)[number]

type PopoverFit = {
  side: PopoverSide
  shift: number
}

type Point = { x: number; y: number }

function popoverIdealRect(
  side: PopoverSide,
  ax: number,
  ay: number,
  w: number,
  h: number,
  gap: number,
) {
  switch (side) {
    case 'top':
      return { left: ax - w / 2, top: ay - gap - h }
    case 'bottom':
      return { left: ax - w / 2, top: ay + gap }
    case 'left':
      return { left: ax - gap - w, top: ay - h / 2 }
    case 'right':
      return { left: ax + gap, top: ay - h / 2 }
  }
}

function clampPopoverShift(
  side: PopoverSide,
  ideal: { left: number; top: number },
  w: number,
  h: number,
) {
  const vw = window.innerWidth
  const vh = window.innerHeight
  const pad = POPOVER_VIEW_PAD
  if (side === 'top' || side === 'bottom') {
    const clampedLeft = Math.min(
      Math.max(ideal.left, pad),
      Math.max(pad, vw - pad - w),
    )
    return {
      shift: clampedLeft - ideal.left,
      left: clampedLeft,
      top: ideal.top,
    }
  }
  const clampedTop = Math.min(
    Math.max(ideal.top, pad),
    Math.max(pad, vh - pad - h),
  )
  return {
    shift: clampedTop - ideal.top,
    left: ideal.left,
    top: clampedTop,
  }
}

function popoverCoversPoints(
  left: number,
  top: number,
  w: number,
  h: number,
  points: readonly Point[],
  radius: number,
) {
  let covered = 0
  for (const p of points) {
    if (
      p.x >= left - radius &&
      p.x <= left + w + radius &&
      p.y >= top - radius &&
      p.y <= top + h + radius
    ) {
      covered += 1
    }
  }
  return covered
}

function fitDiePopover(
  ax: number,
  ay: number,
  w: number,
  h: number,
  gap: number,
  avoidPoints: readonly Point[] = [],
  avoidRadius = 0,
): PopoverFit {
  const vw = window.innerWidth
  const vh = window.innerHeight
  const pad = POPOVER_VIEW_PAD

  let best: PopoverFit = { side: 'top', shift: 0 }
  let bestScore = Number.POSITIVE_INFINITY

  for (const side of POPOVER_SIDES) {
    const ideal = popoverIdealRect(side, ax, ay, w, h, gap)
    const placed = clampPopoverShift(side, ideal, w, h)
    const overflowX =
      Math.max(0, pad - placed.left) +
      Math.max(0, placed.left + w - (vw - pad))
    const overflowY =
      Math.max(0, pad - placed.top) +
      Math.max(0, placed.top + h - (vh - pad))
    const primary =
      side === 'top' || side === 'bottom' ? overflowY : overflowX
    const secondary =
      side === 'top' || side === 'bottom' ? overflowX : overflowY
    const covered = popoverCoversPoints(
      placed.left,
      placed.top,
      w,
      h,
      avoidPoints,
      avoidRadius,
    )
    const score =
      primary * 1000 + secondary + covered * POPOVER_COVER_WEIGHT
    if (score < bestScore) {
      bestScore = score
      best = { side, shift: placed.shift }
    }
  }

  return best
}

/** Map a pointer event to SVG viewBox coordinates. */
function clientToSvgPoint(
  svg: SVGSVGElement,
  clientX: number,
  clientY: number,
): Point {
  const rect = svg.getBoundingClientRect()
  return {
    x: ((clientX - rect.left) / rect.width) * VIEW - FRAME_PAD,
    y: ((clientY - rect.top) / rect.height) * VIEW - FRAME_PAD,
  }
}

/** Simple 3-point crown path centered at origin, sized to piece radius. */
type Props = {
  /** Icon drawn on each player's pieces (default: crown). */
  pieceIcons?: Partial<Record<PlayerColor, PieceIcon>>
  /** Display name per color (follows custom player colors). */
  colorNames?: Partial<Record<PlayerColor, string>>
  caseNumbers?: CaseNumberMode
  caseNumberShift?: number
  homeColorCombo?: number
  middleShrink?: number
  animationSpeed?: number
  game?: GameState | null
  playablePieceIndexes?: ReadonlySet<number>
  playableDieValues?: ReadonlyMap<number, readonly number[]>
  /** Bump after a roll settles to briefly flash movable pieces. */
  playableFlashId?: number
  selectedPieceIndex?: number | null
  pickerMoves?: LegalMove[]
  onPieceClick?: (pieceIndex: number) => void
  /** Select without applying a move (arrow / roving focus). */
  onPieceSelect?: (pieceIndex: number) => void
  onPickMove?: (move: LegalMove) => void
  /** Escape: dismiss picker or clear selection (App decides). */
  onEscape?: () => void
  onClearSelection?: () => void
  onPieceAnimChange?: (animating: boolean) => void
  /** Fired when a capture visually lands (burst). */
  onCaptureBurst?: () => void
  /**
   * When true, tapping the current player’s nest yard rolls the dice.
   * Used by Neness Mode / easy-roll setting.
   */
  easyRollActive?: boolean
  onEasyRoll?: () => void
  /** Neness Mode: expanded hit radius for playable pieces. */
  easyPieceHit?: boolean
  /** Bump to re-focus the roving piece (keyboard-assist re-entry). */
  focusToken?: number
  /** When true, die picker may autofocus; pointer mode leaves focus alone. */
  keyboardAssist?: boolean
}

const PLAYABLE_FLASH_MS = 400

export default function Board({
  pieceIcons,
  colorNames,
  caseNumbers = 'normal',
  caseNumberShift = 1,
  homeColorCombo = 1,
  middleShrink = 0,
  animationSpeed = ANIMATION_SPEED_DEFAULT,
  game = null,
  playablePieceIndexes,
  playableDieValues,
  playableFlashId = 0,
  selectedPieceIndex = null,
  pickerMoves = [],
  onPieceClick,
  onPieceSelect,
  onPickMove,
  onEscape,
  onClearSelection,
  onPieceAnimChange,
  onCaptureBurst,
  easyRollActive = false,
  onEasyRoll,
  easyPieceHit = false,
  focusToken = 0,
  keyboardAssist = false,
}: Props) {
  const palette = useBoardPalette()
  const seatColors = seatColorsForCombo(homeColorCombo)
  const playable = playablePieceIndexes ?? new Set<number>()
  const dieValues = playableDieValues ?? new Map<number, readonly number[]>()
  const pieceElsRef = useRef(new Map<string, SVGGElement | null>())
  const burstHostRef = useRef<CaptureBurstHandle | null>(null)
  const surfaceRef = useRef<HTMLDivElement>(null)
  const popoverRef = useRef<HTMLDivElement>(null)
  const [flashPlayable, setFlashPlayable] = useState(false)
  const [markerNudgeId, setMarkerNudgeId] = useState(0)
  const [popoverFit, setPopoverFit] = useState<PopoverFit>({
    side: 'top',
    shift: 0,
  })

  useEffect(() => {
    if (playableFlashId === 0 || playable.size === 0) return
    setFlashPlayable(true)
    const t = window.setTimeout(() => setFlashPlayable(false), PLAYABLE_FLASH_MS)
    return () => window.clearTimeout(t)
  }, [playableFlashId, playable.size])

  useEffect(() => {
    if (!onEscape && !onClearSelection) return
    if (selectedPieceIndex == null && pickerMoves.length === 0) return
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') (onEscape ?? onClearSelection)?.()
    }
    document.addEventListener('keydown', onKeyDown)
    return () => document.removeEventListener('keydown', onKeyDown)
  }, [onEscape, onClearSelection, selectedPieceIndex, pickerMoves.length])

  const sortedPlayable = game
    ? sortPlayableVisual(game, playable, middleShrink)
    : [...playable].sort((a, b) => a - b)
  const rovingPieceIndex =
    selectedPieceIndex !== null && playable.has(selectedPieceIndex)
      ? selectedPieceIndex
      : (sortedPlayable[0] ?? null)

  const handleCaptureBurst = (at: PieceVisual) => {
    burstHostRef.current?.spawn(at, VIEW, FRAME_PAD)
    onCaptureBurst?.()
  }

  const motion = usePieceMotion(
    game,
    middleShrink,
    onPieceAnimChange,
    pieceElsRef,
    handleCaptureBurst,
    animationSpeed,
  )
  const isAnimating = motion !== null

  useEffect(() => {
    if (!keyboardAssist) return
    if (rovingPieceIndex === null || !game || isAnimating) return
    if (pickerMoves.length > 1) return
    const key = pieceKey(game.currentPlayer, rovingPieceIndex)
    const el = pieceElsRef.current.get(key)
    if (el && document.activeElement !== el) el.focus({ preventScroll: true })
  }, [
    keyboardAssist,
    rovingPieceIndex,
    game,
    isAnimating,
    pickerMoves.length,
    playableFlashId,
    focusToken,
  ])

  function nudgeSelectionMarker() {
    setMarkerNudgeId((n) => n + 1)
  }

  function cyclePlayable(dir: 'left' | 'right' | 'up' | 'down') {
    if (pickerMoves.length > 1) return
    if (sortedPlayable.length === 0 || !game) return
    if (sortedPlayable.length === 1) return
    nudgeSelectionMarker()
    const current =
      selectedPieceIndex !== null && playable.has(selectedPieceIndex)
        ? selectedPieceIndex
        : (sortedPlayable[0] as number)
    const next = nextPlayableInDirection(
      game,
      playable,
      current,
      dir,
      middleShrink,
    )
    if (next === current) return
    const select = onPieceSelect ?? onPieceClick
    select?.(next)
  }

  type DrawnPiece = {
    playerIndex: number
    pieceIndex: number
    seat: HomeSeat
    color: PlayerColor
    pos: PiecePos
    stackIndex: number
    stackCount: number
  }

  const drawn: DrawnPiece[] = []
  if (game) {
    const stacks = new Map<string, { playerIndex: number; pieceIndex: number }[]>()
    for (let p = 0; p < game.pieces.length; p++) {
      const seat = game.seats[p]
      for (let i = 0; i < game.pieces[p].length; i++) {
        const key = occupancyKey(game.pieces[p][i], seat)
        if (!key) continue
        const peers = stacks.get(key)
        if (peers) peers.push({ playerIndex: p, pieceIndex: i })
        else stacks.set(key, [{ playerIndex: p, pieceIndex: i }])
      }
    }

    for (let p = 0; p < game.pieces.length; p++) {
      const seat = game.seats[p]
      const color = seatColors[seat]
      for (let i = 0; i < game.pieces[p].length; i++) {
        const pos = game.pieces[p][i]
        let stackIndex = 0
        let stackCount = 1
        const key = occupancyKey(pos, seat)
        if (key) {
          const peers = stacks.get(key)!
          stackCount = peers.length
          stackIndex = peers.findIndex(
            (x) => x.playerIndex === p && x.pieceIndex === i,
          )
        }
        drawn.push({
          playerIndex: p,
          pieceIndex: i,
          seat,
          color,
          pos,
          stackIndex,
          stackCount,
        })
      }
    }
  }

  /** SVG paint order: stationary → nest-bound (eaten) → other movers (eater on top). */
  function paintLayer(d: DrawnPiece): number {
    if (!motion?.has(pieceKey(d.playerIndex, d.pieceIndex))) return 0
    return d.pos.kind === 'nest' ? 1 : 2
  }
  const paintOrder =
    motion === null
      ? drawn
      : [...drawn].sort((a, b) => paintLayer(a) - paintLayer(b))

  const selectedDrawn =
    game && selectedPieceIndex !== null
      ? drawn.find(
          (d) =>
            d.playerIndex === game.currentPlayer &&
            d.pieceIndex === selectedPieceIndex,
        )
      : undefined

  let popoverStyle: {
    left: string
    top: string
    ['--popover-shift']?: string
  } | null = null
  if (
    !isAnimating &&
    selectedDrawn &&
    pickerMoves.length > 0 &&
    onPickMove
  ) {
    const { x, y } = pieceCenter(
      selectedDrawn.pos,
      selectedDrawn.seat,
      selectedDrawn.pieceIndex,
      middleShrink,
      selectedDrawn.stackIndex,
      selectedDrawn.stackCount,
    )
    popoverStyle = {
      left: `${((x + FRAME_PAD) / VIEW) * 100}%`,
      top: `${((y + FRAME_PAD) / VIEW) * 100}%`,
      '--popover-shift': `${popoverFit.shift}px`,
    }
  }

  useLayoutEffect(() => {
    if (!popoverStyle || !selectedDrawn) return

    const update = () => {
      const surface = surfaceRef.current
      const pop = popoverRef.current
      if (!surface || !pop) return

      const s = surface.getBoundingClientRect()
      const boardToScreen = (x: number, y: number): Point => ({
        x: s.left + ((x + FRAME_PAD) / VIEW) * s.width,
        y: s.top + ((y + FRAME_PAD) / VIEW) * s.height,
      })
      const ax = s.left + (parseFloat(popoverStyle.left) / 100) * s.width
      const ay = s.top + (parseFloat(popoverStyle.top) / 100) * s.height
      const cs = getComputedStyle(pop)
      const fontSize = parseFloat(cs.fontSize) || 16
      const arrowRem = parseFloat(cs.getPropertyValue('--popover-arrow')) || 0.65
      const gapPx = (arrowRem + 0.2) * fontSize
      const avoidRadius = (CASE_SIZE / VIEW) * s.width * 0.55

      const avoidPoints: Point[] = []
      const seen = new Set<string>()
      for (const move of pickerMoves) {
        for (const cell of pathCells(
          selectedDrawn.pos,
          move.to,
          selectedDrawn.seat,
        )) {
          const key =
            cell.kind === 'track' || cell.kind === 'home'
              ? `${cell.kind}:${cell.index}`
              : cell.kind
          if (seen.has(key)) continue
          seen.add(key)
          const c = pieceCenter(
            cell,
            selectedDrawn.seat,
            selectedDrawn.pieceIndex,
            middleShrink,
          )
          avoidPoints.push(boardToScreen(c.x, c.y))
        }
      }

      const next = fitDiePopover(
        ax,
        ay,
        pop.offsetWidth,
        pop.offsetHeight,
        gapPx,
        avoidPoints,
        avoidRadius,
      )
      setPopoverFit((prev) =>
        prev.side === next.side && prev.shift === next.shift ? prev : next,
      )
    }

    update()
    window.addEventListener('resize', update)
    return () => window.removeEventListener('resize', update)
  }, [
    popoverStyle?.left,
    popoverStyle?.top,
    pickerMoves,
    selectedPieceIndex,
    selectedDrawn,
    middleShrink,
  ])

  // Leave keyboard assist: drop focus chrome on pieces / die buttons.
  useEffect(() => {
    if (keyboardAssist) return
    const active = document.activeElement
    if (
      active instanceof Element &&
      (surfaceRef.current?.contains(active) ||
        popoverRef.current?.contains(active))
    ) {
      if (active instanceof HTMLElement || active instanceof SVGElement) {
        active.blur()
      }
    }
    popoverRef.current
      ?.querySelectorAll('.die-picker-btn--nudge')
      .forEach((el) => el.classList.remove('die-picker-btn--nudge'))
  }, [keyboardAssist])

  useEffect(() => {
    if (!popoverStyle || pickerMoves.length === 0) return
    if (!keyboardAssist) return
    const first = popoverRef.current?.querySelector<HTMLButtonElement>(
      '.die-picker-btn',
    )
    first?.focus()
    // Open-signal deps only - not pickerMoves array identity (App rebuilds it each render).
  }, [
    popoverStyle?.left,
    popoverStyle?.top,
    pickerMoves.length,
    selectedPieceIndex,
    keyboardAssist,
  ])

  function cyclePickerFocus(delta: number) {
    const root = popoverRef.current
    if (!root) return
    const buttons = [
      ...root.querySelectorAll<HTMLButtonElement>('.die-picker-btn'),
    ]
    if (buttons.length === 0) return
    if (buttons.length === 1) {
      buttons[0]!.classList.remove('die-picker-btn--nudge')
      // Force reflow so the nudge animation can replay.
      void buttons[0]!.offsetWidth
      buttons[0]!.classList.add('die-picker-btn--nudge')
      return
    }
    const active = document.activeElement
    const idx = buttons.findIndex((b) => b === active)
    const from = idx >= 0 ? idx : 0
    const next = buttons[(from + delta + buttons.length) % buttons.length]!
    next.focus()
  }

  function onPopoverKeyDown(e: ReactKeyboardEvent<HTMLDivElement>) {
    if (
      e.key === 'ArrowRight' ||
      e.key === 'ArrowDown' ||
      e.key === 'ArrowLeft' ||
      e.key === 'ArrowUp'
    ) {
      e.preventDefault()
      e.stopPropagation()
      cyclePickerFocus(
        e.key === 'ArrowRight' || e.key === 'ArrowDown' ? 1 : -1,
      )
      return
    }
    if (e.key === 'Enter' || e.key === ' ') {
      const active = document.activeElement
      if (
        active instanceof HTMLButtonElement &&
        active.classList.contains('die-picker-btn') &&
        popoverRef.current?.contains(active)
      ) {
        e.preventDefault()
        e.stopPropagation()
        active.click()
      }
    }
  }

  const handleBoardClick = (
    e: React.MouseEvent<SVGSVGElement>,
  ) => {
    const pt = clientToSvgPoint(e.currentTarget, e.clientX, e.clientY)
    if (
      !isAnimating &&
      game &&
      onPieceClick &&
      playable.size > 0
    ) {
      let bestIndex: number | null = null
      let bestDist = easyPieceHit ? PIECE_HIT_R_EASY : PIECE_HIT_R
      for (const d of drawn) {
        if (d.playerIndex !== game.currentPlayer) continue
        if (!playable.has(d.pieceIndex)) continue
        // Clicks only run when !isAnimating, so use laid-out centers.
        const { x, y } = pieceCenter(
          d.pos,
          d.seat,
          d.pieceIndex,
          middleShrink,
          d.stackIndex,
          d.stackCount,
        )
        const dist = Math.hypot(pt.x - x, pt.y - y)
        if (dist <= bestDist) {
          bestDist = dist
          bestIndex = d.pieceIndex
        }
      }
      if (bestIndex !== null) {
        onPieceClick(bestIndex)
        return
      }
    }
    if (easyRollActive && onEasyRoll && game) {
      const seat = game.seats[game.currentPlayer]
      if (seat && pointInNestYard(pt.x, pt.y, seat)) {
        onEasyRoll()
        return
      }
    }
    onClearSelection?.()
  }

  const surfaceClass = [
    'board-surface',
    easyRollActive ? 'board-surface--rollable' : '',
  ]
    .filter(Boolean)
    .join(' ')

  return (
    <div className={surfaceClass} ref={surfaceRef}>
    <svg
      className="board-svg"
      viewBox={`${-FRAME_PAD} ${-FRAME_PAD} ${VIEW} ${VIEW}`}
      role="group"
      aria-label={
        easyRollActive
          ? 'Parchisi board - tap your nest to roll'
          : 'Parchisi board'
      }
      onClick={handleBoardClick}
    >
      <defs>
        <radialGradient
          id="piece-glow-playable"
          gradientUnits="userSpaceOnUse"
          cx={0}
          cy={0}
          r={HIGHLIGHT_R}
        >
          {pieceGlowStops('var(--piece-playable)')}
        </radialGradient>
        <radialGradient
          id="piece-glow-selected"
          gradientUnits="userSpaceOnUse"
          cx={0}
          cy={0}
          r={HIGHLIGHT_R}
        >
          {pieceGlowStops('var(--accent)')}
        </radialGradient>
      </defs>
      <rect
        x={-FRAME_PAD}
        y={-FRAME_PAD}
        width={VIEW}
        height={VIEW}
        fill={palette.border}
      />
      <StaticBoard
        caseNumbers={caseNumbers}
        caseNumberShift={caseNumberShift}
        homeColorCombo={homeColorCombo}
        middleShrink={middleShrink}
      />

      {paintOrder.map(
        ({
          playerIndex,
          pieceIndex,
          seat,
          color,
          pos,
          stackIndex,
          stackCount,
        }) => {
          const key = pieceKey(playerIndex, pieceIndex)
          const moving = motion?.get(key)
          const laid = pieceCenter(
            pos,
            seat,
            pieceIndex,
            middleShrink,
            moving ? 0 : stackIndex,
            moving ? 1 : stackCount,
          )
          const { x, y } = moving ?? laid
          const isCurrent = game !== null && playerIndex === game.currentPlayer
          const canPlay =
            !isAnimating && isCurrent && playable.has(pieceIndex)
          const selected =
            isCurrent && selectedPieceIndex === pieceIndex && canPlay
          // Cyan ring only while the keyboard helper strip is visible.
          const showSelectedMarker = selected && keyboardAssist
          const isRoving = canPlay && pieceIndex === rovingPieceIndex
          const dieLabel = canPlay ? dieValues.get(pieceIndex) : undefined
          const pieceClass = [
            'piece',
            canPlay ? 'piece--playable' : '',
            canPlay && flashPlayable ? 'piece--flash' : '',
            showSelectedMarker ? 'piece--selected' : '',
            moving ? 'piece--moving' : '',
          ]
            .filter(Boolean)
            .join(' ')

          return (
            <g
              key={`p-${playerIndex}-${pieceIndex}`}
              ref={(el) => {
                if (el) pieceElsRef.current.set(key, el)
                else pieceElsRef.current.delete(key)
              }}
              className={pieceClass}
              transform={`translate(${x.toFixed(3)} ${y.toFixed(3)})`}
              style={canPlay ? { cursor: 'pointer' } : undefined}
              role={canPlay ? 'button' : undefined}
              tabIndex={canPlay ? (isRoving ? 0 : -1) : undefined}
              aria-pressed={canPlay ? selected : undefined}
              aria-label={
                canPlay
                  ? pieceAriaLabel(
                      colorNames?.[color] ?? capitalizeColor(color),
                      pieceIndex,
                      dieLabel,
                    )
                  : undefined
              }
              onKeyDown={
                canPlay
                  ? (e) => {
                      if (e.key === 'ArrowRight') {
                        e.preventDefault()
                        e.stopPropagation()
                        cyclePlayable('right')
                        return
                      }
                      if (e.key === 'ArrowLeft') {
                        e.preventDefault()
                        e.stopPropagation()
                        cyclePlayable('left')
                        return
                      }
                      if (e.key === 'ArrowDown') {
                        e.preventDefault()
                        e.stopPropagation()
                        cyclePlayable('down')
                        return
                      }
                      if (e.key === 'ArrowUp') {
                        e.preventDefault()
                        e.stopPropagation()
                        cyclePlayable('up')
                        return
                      }
                      if (e.key !== 'Enter' && e.key !== ' ') return
                      e.preventDefault()
                      e.stopPropagation()
                      onPieceClick?.(pieceIndex)
                    }
                  : undefined
              }
            >
              {canPlay ? (
                <circle
                  className="piece-highlight"
                  r={HIGHLIGHT_R}
                  fill={
                    showSelectedMarker
                      ? 'url(#piece-glow-selected)'
                      : 'url(#piece-glow-playable)'
                  }
                />
              ) : null}
              {showSelectedMarker ? (
                <circle
                  key={`sel-ring-${markerNudgeId}`}
                  className={
                    markerNudgeId > 0
                      ? 'piece-selected-ring piece-selected-ring--nudge'
                      : 'piece-selected-ring'
                  }
                  r={SELECTED_RING_R}
                />
              ) : null}
              <circle
                r={PIECE_R}
                fill={palette[color]}
                /* Dark rim so pieces stay visible on matching nest/home colors. */
                stroke={palette.border}
                strokeWidth={PIECE_STROKE_W}
              />
              {dieLabel && dieLabel.length > 0 ? (
                <text
                  className="piece-die-label"
                  fontSize={
                    dieLabel.length > 1 ? PIECE_R * 0.95 : PIECE_R * 1.2
                  }
                  strokeWidth={PIECE_R * 0.28}
                >
                  {dieLabel.map(formatMoveValue).join(', ')}
                </text>
              ) : (
                <PieceIconShape
                  className="piece-crown"
                  icon={pieceIcons?.[color] ?? 'crown'}
                  r={PIECE_R}
                />
              )}
            </g>
          )
        },
      )}
      {easyRollActive && game ? (
        <rect
          className="board-easy-roll-zone"
          x={NEST_ORIGINS[game.seats[game.currentPlayer]!].x}
          y={NEST_ORIGINS[game.seats[game.currentPlayer]!].y}
          width={VISUAL_THIRD}
          height={VISUAL_THIRD}
          fill="transparent"
        />
      ) : null}
    </svg>

    <CaptureBurstHost handleRef={burstHostRef} />

    {popoverStyle && onPickMove ? (
      <div
        ref={popoverRef}
        className="piece-die-popover"
        data-side={popoverFit.side}
        style={popoverStyle}
        role="menu"
        aria-label="Choose die"
        onClick={(e) => e.stopPropagation()}
        onKeyDown={onPopoverKeyDown}
      >
        {pickerMoves.map((move) => (
          <button
            key={`${move.dieIndices.join(',')}-${move.value}`}
            type="button"
            className="die-picker-btn"
            role="menuitem"
            onClick={() => onPickMove(move)}
          >
            {formatMoveValue(move.value)}
          </button>
        ))}
      </div>
    ) : null}
    </div>
  )
}
