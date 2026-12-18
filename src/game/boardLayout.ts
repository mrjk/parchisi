import {
  ARM_LENGTH,
  CENTER_END,
  CENTER_START,
  CENTER_SIZE,
  COLORS,
  GRID,
  MID,
  type PlayerColor,
} from './constants'
import { MIDDLE_SHRINK_MAX } from './boardSettings'
import type { HomeSeat } from './homeSeats'
import { HOME_SEATS } from './homeSeats'

/**
 * Geometry curve is scaled to 100 so slider values 0…MIDDLE_SHRINK_MAX keep the
 * same look as before the max was capped (at max ≈ arm cases meet the home edge).
 */
const MIDDLE_SHRINK_GEOMETRY_SCALE = 100

/**
 * At geometry-scale 100 the goal square is 1/CENTER_SIZE of its default span
 * (one center-band cell at the 0 layout).
 */
const MIDDLE_SHRINK_SPAN_FACTOR = 1 - 1 / CENTER_SIZE

export type Cell = { col: number; row: number }

const LAST = GRID - 1

/** One visual third of the board (nest | path | nest). */
export const VISUAL_THIRD = 1

/** Full board in visual units (3 equal thirds). */
export const VISUAL_SIZE = VISUAL_THIRD * 3

/** Display track number (1-68) → grid cell. */
export const TRACK_CELLS: Cell[] = (() => {
  const cells: Cell[] = new Array(68)
  // Bottom arm, right col: 1-8 (outer → inner)
  for (let i = 0; i < ARM_LENGTH; i++) {
    cells[i] = { col: MID + 1, row: LAST - i }
  }
  // Right arm, bottom row: 9-16 (inner → outer)
  for (let i = 0; i < ARM_LENGTH; i++) {
    cells[ARM_LENGTH + i] = { col: CENTER_END + 1 + i, row: MID + 1 }
  }
  // Right arm outer middle: 17
  cells[16] = { col: LAST, row: MID }
  // Right arm, top row: 18-25 (outer → inner)
  for (let i = 0; i < ARM_LENGTH; i++) {
    cells[17 + i] = { col: LAST - i, row: MID - 1 }
  }
  // Top arm, right col: 26-33 (inner → outer)
  for (let i = 0; i < ARM_LENGTH; i++) {
    cells[25 + i] = { col: MID + 1, row: CENTER_START - 1 - i }
  }
  // Top arm outer middle: 34
  cells[33] = { col: MID, row: 0 }
  // Top arm, left col: 35-42 (outer → inner)
  for (let i = 0; i < ARM_LENGTH; i++) {
    cells[34 + i] = { col: MID - 1, row: i }
  }
  // Left arm, top row: 43-50 (inner → outer)
  for (let i = 0; i < ARM_LENGTH; i++) {
    cells[42 + i] = { col: CENTER_START - 1 - i, row: MID - 1 }
  }
  // Left arm outer middle: 51
  cells[50] = { col: 0, row: MID }
  // Left arm, bottom row: 52-59 (outer → inner)
  for (let i = 0; i < ARM_LENGTH; i++) {
    cells[51 + i] = { col: i, row: MID + 1 }
  }
  // Bottom arm, left col: 60-67 (inner → outer)
  for (let i = 0; i < ARM_LENGTH; i++) {
    cells[59 + i] = { col: MID - 1, row: CENTER_END + 1 + i }
  }
  // Bottom arm outer middle: 68
  cells[67] = { col: MID, row: LAST }
  return cells
})()

/** Nest-exit / start squares by seat (display numbers). */
export const START_SQUARES: Record<HomeSeat, number> = {
  se: 5,
  ne: 22,
  nw: 39,
  sw: 56,
}

/** Protection / safe track cells (physical indices). At default shift: 8, 13, 25, 30, 42, 47, 59, 64. */
export const SAFE_SQUARES = [12, 17, 29, 34, 46, 51, 63, 68] as const

/** Stroke-only rings (visual match to reference). */
export const RING_SQUARES = [8, 25, 42, 59] as const

export function isCrossCell(col: number, row: number): boolean {
  return (
    (col >= CENTER_START && col <= CENTER_END) ||
    (row >= CENTER_START && row <= CENTER_END)
  )
}

export function isCenterCell(col: number, row: number): boolean {
  return (
    col >= CENTER_START &&
    col <= CENTER_END &&
    row >= CENTER_START &&
    row <= CENTER_END
  )
}

/** Home stretch cells toward center (7 each), excluding the outer safe. */
export function homeStretch(seat: HomeSeat): Cell[] {
  switch (seat) {
    case 'nw':
      return Array.from({ length: 7 }, (_, i) => ({ col: MID, row: 1 + i }))
    case 'ne':
      return Array.from({ length: 7 }, (_, i) => ({
        col: LAST - 1 - i,
        row: MID,
      }))
    case 'se':
      return Array.from({ length: 7 }, (_, i) => ({
        col: MID,
        row: LAST - 1 - i,
      }))
    case 'sw':
      return Array.from({ length: 7 }, (_, i) => ({ col: 1 + i, row: MID }))
  }
}

/** Nest center in the middle of each visual nest third. */
export const NEST_CENTERS: Record<HomeSeat, { col: number; row: number }> = {
  nw: { col: VISUAL_THIRD / 2, row: VISUAL_THIRD / 2 },
  ne: { col: VISUAL_THIRD * 2.5, row: VISUAL_THIRD / 2 },
  se: { col: VISUAL_THIRD * 2.5, row: VISUAL_THIRD * 2.5 },
  sw: { col: VISUAL_THIRD / 2, row: VISUAL_THIRD * 2.5 },
}

/** Top-left corner of each nest yard (visual units). */
export const NEST_ORIGINS: Record<HomeSeat, { x: number; y: number }> = {
  nw: { x: 0, y: 0 },
  ne: { x: VISUAL_THIRD * 2, y: 0 },
  se: { x: VISUAL_THIRD * 2, y: VISUAL_THIRD * 2 },
  sw: { x: 0, y: VISUAL_THIRD * 2 },
}

/** Whether a board point lies inside a seat’s nest yard. */
export function pointInNestYard(
  x: number,
  y: number,
  seat: HomeSeat,
): boolean {
  const o = NEST_ORIGINS[seat]
  return (
    x >= o.x &&
    x <= o.x + VISUAL_THIRD &&
    y >= o.y &&
    y <= o.y + VISUAL_THIRD
  )
}

export const NEST_COLOR: Record<PlayerColor, string> = {
  red: COLORS.red,
  blue: COLORS.blue,
  yellow: COLORS.yellow,
  green: COLORS.green,
}

function parseHexChannels(hex: string): [number, number, number] {
  const raw = hex.replace('#', '')
  const n =
    raw.length === 3
      ? raw
          .split('')
          .map((c) => c + c)
          .join('')
      : raw
  return [
    parseInt(n.slice(0, 2), 16),
    parseInt(n.slice(2, 4), 16),
    parseInt(n.slice(4, 6), 16),
  ]
}

function rgbString(r: number, g: number, b: number): string {
  return `rgb(${r} ${g} ${b})`
}

/** Mix a hex color toward white. */
export function lightenHex(hex: string, amount = 0.62): string {
  const mix = (channel: number) =>
    Math.round(channel + (255 - channel) * amount)
  const [r, g, b] = parseHexChannels(hex)
  return rgbString(mix(r), mix(g), mix(b))
}

/** Mix a hex color toward black. */
export function darkenHex(hex: string, amount = 0.2): string {
  const mix = (channel: number) => Math.round(channel * (1 - amount))
  const [r, g, b] = parseHexChannels(hex)
  return rgbString(mix(r), mix(g), mix(b))
}

/** Outer nest yard fill (saturated player color). */
export function nestBackground(hex: string): string {
  return hex
}

/** Inner rounded pad inside the nest (slightly darkened). */
export function nestPadBackground(hex: string): string {
  return darkenHex(hex, 0.16)
}

/** Circle under each nest starting slot (much darker). */
export function nestSlotBackground(hex: string): string {
  return darkenHex(hex, 0.48)
}

/** Visual span of the center goal band for a given middle-shrink setting. */
export function middleBandSpan(middleShrink = 0): number {
  const t =
    Math.min(MIDDLE_SHRINK_MAX, Math.max(0, middleShrink)) /
    MIDDLE_SHRINK_GEOMETRY_SCALE
  return VISUAL_THIRD * (1 - MIDDLE_SHRINK_SPAN_FACTOR * t)
}

/** Visual span of each outer nest/arm band (grows as the middle shrinks). */
export function outerBandSpan(middleShrink = 0): number {
  return (VISUAL_SIZE - middleBandSpan(middleShrink)) / 2
}

/** Goal triangle SVG points for the (possibly shrunk) center square. */
export function goalTrianglePoints(
  seat: HomeSeat,
  middleShrink = 0,
): string {
  const o = outerBandSpan(middleShrink)
  const s = middleBandSpan(middleShrink)
  const mid = o + s / 2
  const goal = `${mid},${mid}`
  switch (seat) {
    case 'nw':
      return `${o},${o} ${o + s},${o} ${goal}`
    case 'ne':
      return `${o + s},${o} ${o + s},${o + s} ${goal}`
    case 'se':
      return `${o + s},${o + s} ${o},${o + s} ${goal}`
    case 'sw':
      return `${o},${o + s} ${o},${o} ${goal}`
  }
}

export { HOME_SEATS }

/**
 * Map logical grid indices onto the visual board.
 *
 * Cross thickness (center cols/rows) stays VISUAL_THIRD so arms stick to homes
 * and never change width (vertical) / height (horizontal). Outer bands grow
 * toward the shrunk goal; elbow overlaps are split on the diagonal (see
 * `cellPolygon`).
 */
function axisSpan(
  index: number,
  middleShrink = 0,
): { origin: number; count: number; local: number; span: number } {
  const goal = middleBandSpan(middleShrink)
  const outer = outerBandSpan(middleShrink)
  if (index < CENTER_START) {
    return { origin: 0, count: ARM_LENGTH, local: index, span: outer }
  }
  if (index > CENTER_END) {
    return {
      origin: outer + goal,
      count: ARM_LENGTH,
      local: index - CENTER_END - 1,
      span: outer,
    }
  }
  // Fixed cross thickness - abut homes; independent of goal shrink.
  return {
    origin: VISUAL_THIRD,
    count: CENTER_SIZE,
    local: index - CENTER_START,
    span: VISUAL_THIRD,
  }
}

export type CellRect = { x: number; y: number; w: number; h: number }

export type Pt = { x: number; y: number }

export function cellRect(
  col: number,
  row: number,
  middleShrink = 0,
): CellRect {
  const xSpan = axisSpan(col, middleShrink)
  const ySpan = axisSpan(row, middleShrink)
  const w = xSpan.span / xSpan.count
  const h = ySpan.span / ySpan.count
  return {
    x: xSpan.origin + xSpan.local * w,
    y: ySpan.origin + ySpan.local * h,
    w,
    h,
  }
}

function rectCorners(r: CellRect): Pt[] {
  return [
    { x: r.x, y: r.y },
    { x: r.x + r.w, y: r.y },
    { x: r.x + r.w, y: r.y + r.h },
    { x: r.x, y: r.y + r.h },
  ]
}

function ptsToSvg(poly: Pt[]): string {
  return poly.map((p) => `${p.x},${p.y}`).join(' ')
}

/** Clip polygon to the half-plane on the left of directed segment A→B. */
function clipLeftOf(poly: Pt[], a: Pt, b: Pt): Pt[] {
  if (poly.length === 0) return poly
  const eps = 1e-12
  const inside = (p: Pt) =>
    (b.x - a.x) * (p.y - a.y) - (b.y - a.y) * (p.x - a.x) >= -eps
  const intersect = (p: Pt, q: Pt): Pt => {
    const dx = q.x - p.x
    const dy = q.y - p.y
    const ex = a.x - b.x
    const ey = a.y - b.y
    const denom = dx * ey - dy * ex
    if (Math.abs(denom) < eps) return { x: q.x, y: q.y }
    const t = ((a.x - p.x) * ey - (a.y - p.y) * ex) / denom
    return { x: p.x + t * dx, y: p.y + t * dy }
  }
  const out: Pt[] = []
  for (let i = 0; i < poly.length; i++) {
    const cur = poly[i]
    const prev = poly[(i + poly.length - 1) % poly.length]
    const curIn = inside(cur)
    const prevIn = inside(prev)
    if (curIn) {
      if (!prevIn) out.push(intersect(prev, cur))
      out.push(cur)
    } else if (prevIn) {
      out.push(intersect(prev, cur))
    }
  }
  return out
}

/**
 * Cell outline as SVG points. When middle-shrink makes vertical and horizontal
 * arms overlap at an elbow, the shared rectangle is split by the
 * outer→inner diagonal so each case keeps half.
 */
export function cellPolygon(
  col: number,
  row: number,
  middleShrink = 0,
): string {
  return ptsToSvg(cellPolygonPts(col, row, middleShrink))
}

function cellPolygonPts(
  col: number,
  row: number,
  middleShrink = 0,
): Pt[] {
  const r = cellRect(col, row, middleShrink)
  let poly = rectCorners(r)
  const H = VISUAL_THIRD
  const G = middleBandSpan(middleShrink)
  const M = outerBandSpan(middleShrink)
  if (M <= H + 1e-9) return poly

  const inCenterCol = col >= CENTER_START && col <= CENTER_END
  const inCenterRow = row >= CENTER_START && row <= CENTER_END

  const nwO = { x: H, y: H }
  const nwI = { x: M, y: M }
  const neO = { x: H * 2, y: H }
  const neI = { x: M + G, y: M }
  const seO = { x: H * 2, y: H * 2 }
  const seI = { x: M + G, y: M + G }
  const swO = { x: H, y: H * 2 }
  const swI = { x: M, y: M + G }

  if (inCenterCol && !inCenterRow) {
    if (row < CENTER_START) {
      // Top arm: north of NW / NE diagonals
      poly = clipLeftOf(poly, nwI, nwO)
      poly = clipLeftOf(poly, neO, neI)
    } else {
      // Bottom arm: south of SW / SE diagonals
      poly = clipLeftOf(poly, swO, swI)
      poly = clipLeftOf(poly, seI, seO)
    }
  } else if (inCenterRow && !inCenterCol) {
    if (col < CENTER_START) {
      // Left arm: west of NW / SW diagonals
      poly = clipLeftOf(poly, nwO, nwI)
      poly = clipLeftOf(poly, swI, swO)
    } else {
      // Right arm: east of NE / SE diagonals
      poly = clipLeftOf(poly, neI, neO)
      poly = clipLeftOf(poly, seO, seI)
    }
  }

  return poly
}

function clamp(n: number, lo: number, hi: number): number {
  return Math.min(hi, Math.max(lo, n))
}

/**
 * Anchor for labels / stars. Arm cells stay on the column or row centerline
 * (not the clipped-polygon centroid) so numbers stay vertically / horizontally
 * aligned; the free axis is kept inside the visible outline.
 */
export function cellCenter(
  col: number,
  row: number,
  middleShrink = 0,
): { x: number; y: number } {
  const r = cellRect(col, row, middleShrink)
  const cx = r.x + r.w / 2
  const cy = r.y + r.h / 2
  const poly = cellPolygonPts(col, row, middleShrink)
  if (poly.length === 0) return { x: cx, y: cy }

  let xMin = Infinity
  let xMax = -Infinity
  let yMin = Infinity
  let yMax = -Infinity
  for (const p of poly) {
    if (p.x < xMin) xMin = p.x
    if (p.x > xMax) xMax = p.x
    if (p.y < yMin) yMin = p.y
    if (p.y > yMax) yMax = p.y
  }

  const inCenterCol = col >= CENTER_START && col <= CENTER_END
  const inCenterRow = row >= CENTER_START && row <= CENTER_END
  const mid = VISUAL_SIZE / 2

  if (inCenterCol && !inCenterRow) {
    // Vertical column - shared X; pull toward middle corridor if axis is clipped away
    const x =
      cx >= xMin && cx <= xMax ? cx : mid > cx ? xMax : xMin
    const y = cy >= yMin && cy <= yMax ? cy : (yMin + yMax) / 2
    return { x, y }
  }

  if (inCenterRow && !inCenterCol) {
    // Horizontal row - shared Y; pull toward middle corridor when clipped
    const y =
      cy >= yMin && cy <= yMax ? cy : mid > cy ? yMax : yMin
    let x = cx >= xMin && cx <= xMax ? cx : mid > cx ? xMax : xMin
    if (xMax - xMin < r.w * 0.9) {
      x = clamp(x + (mid - x) * 0.5, xMin, xMax)
    }
    return { x, y }
  }

  return { x: cx, y: cy }
}

/** Label rotation (degrees) so numbers read upright relative to each arm. */
export function trackLabelAngle(n: number): number {
  if (n >= 1 && n <= 8) return 0
  if (n >= 9 && n <= 25) return -90
  if (n >= 26 && n <= 42) return 180
  if (n >= 43 && n <= 59) return 90
  return 0 // 60-68
}

export { GRID, ARM_LENGTH, CENTER_START, CENTER_END, CENTER_SIZE, MID }
