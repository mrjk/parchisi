import { memo } from 'react'
import type { PlayerColor } from '../game/constants'
import {
  GRID,
  HOME_SEATS,
  NEST_ORIGINS,
  SAFE_SQUARES,
  START_SQUARES,
  TRACK_CELLS,
  VISUAL_SIZE,
  VISUAL_THIRD,
  cellCenter,
  cellPolygon,
  cellRect,
  goalTrianglePoints,
  homeStretch,
  isCenterCell,
  isCrossCell,
  nestBackground,
  nestPadBackground,
  nestSlotBackground,
  trackLabelAngle,
} from '../game/boardLayout'
import type { CaseNumberMode } from '../game/boardSettings'
import { shiftedCaseNumber } from '../game/boardSettings'
import { seatColorsForCombo, type HomeSeat } from '../game/homeSeats'
import {
  CASE_LABEL_EDGE_PAD,
  NEST_SLOT_LOCAL,
  PIECE_R,
  towardBoardCenter,
} from '../game/pieceLayout'
import { useBoardPalette } from './themeContext'

const STROKE = 0.006
const NEST_PAD_INSET = VISUAL_THIRD * 0.11
const NEST_PAD_RX = VISUAL_THIRD * 0.14
const NEST_SLOT_R = PIECE_R * 1.22

function cellKey(col: number, row: number) {
  return `${col},${row}`
}

/** Five-point star polygon points centered in a cell. */
function starPoints(
  cx: number,
  cy: number,
  outerR: number,
  innerR: number,
): string {
  const pts: string[] = []
  for (let i = 0; i < 10; i++) {
    const r = i % 2 === 0 ? outerR : innerR
    const a = -Math.PI / 2 + (i * Math.PI) / 5
    pts.push(`${cx + Math.cos(a) * r},${cy + Math.sin(a) * r}`)
  }
  return pts.join(' ')
}

const CROSS_CELLS: { col: number; row: number }[] = (() => {
  const cells: { col: number; row: number }[] = []
  for (let row = 0; row < GRID; row++) {
    for (let col = 0; col < GRID; col++) {
      if (isCrossCell(col, row) && !isCenterCell(col, row)) {
        cells.push({ col, row })
      }
    }
  }
  return cells
})()

const SAFE_SET = new Set<number>(SAFE_SQUARES)
const SAFE_CELL_KEYS = new Set(
  SAFE_SQUARES.map((n) => {
    const cell = TRACK_CELLS[n - 1]
    return cellKey(cell.col, cell.row)
  }),
)

function NestYard({ seat, color }: { seat: HomeSeat; color: PlayerColor }) {
  const palette = useBoardPalette()
  const hex = palette[color]
  const { x, y } = NEST_ORIGINS[seat]
  const pad = VISUAL_THIRD - NEST_PAD_INSET * 2

  return (
    <g transform={`translate(${x} ${y})`}>
      <rect
        x={0}
        y={0}
        width={VISUAL_THIRD}
        height={VISUAL_THIRD}
        fill={nestBackground(hex)}
        stroke={palette.ink}
        strokeWidth={STROKE}
      />
      <rect
        x={NEST_PAD_INSET}
        y={NEST_PAD_INSET}
        width={pad}
        height={pad}
        rx={NEST_PAD_RX}
        ry={NEST_PAD_RX}
        fill={nestPadBackground(hex)}
      />
      {NEST_SLOT_LOCAL.map((slot, i) => (
        <circle
          key={`slot-${seat}-${i}`}
          cx={slot.x}
          cy={slot.y}
          r={NEST_SLOT_R}
          fill={nestSlotBackground(hex)}
        />
      ))}
    </g>
  )
}

type Props = {
  caseNumbers: CaseNumberMode
  caseNumberShift: number
  homeColorCombo: number
  middleShrink: number
}

/** Path/nests/labels - memoized so game ticks do not rebuild geometry. */
function StaticBoard({
  caseNumbers,
  caseNumberShift,
  homeColorCombo,
  middleShrink,
}: Props) {
  const palette = useBoardPalette()
  const seatColors = seatColorsForCombo(homeColorCombo)

  const startByCell = new Map<string, PlayerColor>()
  for (const seat of HOME_SEATS) {
    const color = seatColors[seat]
    const cell = TRACK_CELLS[START_SQUARES[seat] - 1]
    startByCell.set(cellKey(cell.col, cell.row), color)
  }

  const homeFill = new Map<string, string>()
  for (const seat of HOME_SEATS) {
    const fill = palette[seatColors[seat]]
    for (const cell of homeStretch(seat)) {
      homeFill.set(cellKey(cell.col, cell.row), fill)
    }
  }

  const rect = (col: number, row: number) => cellRect(col, row, middleShrink)
  const center = (col: number, row: number) =>
    cellCenter(col, row, middleShrink)
  const poly = (col: number, row: number) =>
    cellPolygon(col, row, middleShrink)

  return (
    <g className="board-static" pointerEvents="none">
      <rect
        x={0}
        y={0}
        width={VISUAL_SIZE}
        height={VISUAL_SIZE}
        fill={palette.board}
      />

      {HOME_SEATS.map((seat) => (
        <NestYard key={seat} seat={seat} color={seatColors[seat]} />
      ))}

      {CROSS_CELLS.map(({ col, row }) => {
        const key = cellKey(col, row)
        const points = poly(col, row)
        if (!points) return null
        const startColor = startByCell.get(key)
        const fill = startColor
          ? palette[startColor]
          : SAFE_CELL_KEYS.has(key)
            ? palette.safe
            : (homeFill.get(key) ?? palette.board)
        return (
          <polygon
            key={key}
            points={points}
            fill={fill}
            stroke={palette.ink}
            strokeWidth={STROKE}
          />
        )
      })}

      {HOME_SEATS.flatMap((seat) =>
        homeStretch(seat)
          .filter((c) => isCenterCell(c.col, c.row))
          .map((c) => {
            const points = poly(c.col, c.row)
            if (!points) return null
            return (
              <polygon
                key={`home-${seat}-${c.col}-${c.row}`}
                points={points}
                fill={palette[seatColors[seat]]}
                stroke={palette.ink}
                strokeWidth={STROKE}
              />
            )
          }),
      )}

      {HOME_SEATS.map((seat) => (
        <polygon
          key={`goal-${seat}`}
          points={goalTrianglePoints(seat, middleShrink)}
          fill={palette[seatColors[seat]]}
          stroke={palette.ink}
          strokeWidth={STROKE}
        />
      ))}

      {SAFE_SQUARES.map((n) => {
        const cell = TRACK_CELLS[n - 1]
        const { x, y } = center(cell.col, cell.row)
        const { w, h } = rect(cell.col, cell.row)
        const outer = Math.min(w, h) * 0.28
        const inner = outer * 0.42
        return (
          <polygon
            key={`star-${n}`}
            points={starPoints(x, y, outer, inner)}
            fill={palette.safeStar}
            stroke={palette.ink}
            strokeWidth={STROKE * 0.6}
          />
        )
      })}

      {TRACK_CELLS.map((cell, i) => {
        const physical = i + 1
        if (SAFE_SET.has(physical)) return null
        const n = shiftedCaseNumber(physical, caseNumberShift)
        const angle = caseNumbers === 'multi' ? trackLabelAngle(physical) : 0
        const { x: cx, y: cy } = center(cell.col, cell.row)
        const { w, h } = rect(cell.col, cell.row)
        // Pin to the inward edge (right/left/top/bottom per arm).
        const dir = towardBoardCenter(cell.col, cell.row, 1)
        const padX = w * CASE_LABEL_EDGE_PAD
        const padY = h * CASE_LABEL_EDGE_PAD
        const x = cx + dir.x * (w / 2 - padX)
        const y = cy + dir.y * (h / 2 - padY)
        const textAnchor =
          dir.x > 0 ? 'end' : dir.x < 0 ? 'start' : 'middle'
        const dominantBaseline =
          dir.y > 0 ? 'auto' : dir.y < 0 ? 'hanging' : 'central'
        return (
          <text
            key={`n-${physical}`}
            x={x}
            y={y}
            fill={palette.caseNumber}
            fontSize={Math.min(w, h) * 0.34}
            fontFamily="Arial, Helvetica, sans-serif"
            fontWeight={600}
            textAnchor={textAnchor}
            dominantBaseline={dominantBaseline}
            transform={`rotate(${angle} ${x} ${y})`}
          >
            {n}
          </text>
        )
      })}
    </g>
  )
}

export default memo(StaticBoard)
