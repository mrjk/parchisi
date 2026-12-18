import { PLAYER_COLORS, type PlayerColor } from './constants'
import type { BoardPalette } from './themes'

/**
 * Per-player cosmetics, keyed by the player's color identity (red/blue/…),
 * which stays stable across seat swaps. Purely visual: rules never read this.
 */
export type PieceIcon =
  | 'crown'
  | 'star'
  | 'heart'
  | 'diamond'
  | 'bolt'
  | 'moon'
  | 'dot'
  | 'none'

export const PIECE_ICONS: readonly PieceIcon[] = [
  'crown',
  'star',
  'heart',
  'diamond',
  'bolt',
  'moon',
  'dot',
  'none',
]

export const PIECE_ICON_LABELS: Record<PieceIcon, string> = {
  crown: 'Crown',
  star: 'Star',
  heart: 'Heart',
  diamond: 'Diamond',
  bolt: 'Bolt',
  moon: 'Moon',
  dot: 'Dot',
  none: 'Plain',
}

export type DiceStyleId =
  | 'ivory'
  | 'match'
  | 'ebony'
  | 'ruby'
  | 'sapphire'
  | 'jade'
  | 'gold'

export const DICE_STYLE_IDS: readonly DiceStyleId[] = [
  'ivory',
  'match',
  'ebony',
  'ruby',
  'sapphire',
  'jade',
  'gold',
]

export type DiceColors = { from: string; to: string; pip: string }

/** Fixed dice looks; `match` is derived from the player color. */
const DICE_PRESETS: Record<Exclude<DiceStyleId, 'match'>, DiceColors> = {
  ivory: { from: '#fffcf7', to: '#e6e2da', pip: '#2a2a2a' },
  ebony: { from: '#4a4744', to: '#1f1d1b', pip: '#f5f0e6' },
  ruby: { from: '#ef6a5e', to: '#b52d24', pip: '#fff8f0' },
  sapphire: { from: '#5aa2f0', to: '#1f5fb0', pip: '#ffffff' },
  jade: { from: '#6fdba6', to: '#1c8f56', pip: '#ffffff' },
  gold: { from: '#ffe69a', to: '#d6a21e', pip: '#3a2a10' },
}

export const DICE_STYLE_LABELS: Record<DiceStyleId, string> = {
  ivory: 'Ivory',
  match: 'My color',
  ebony: 'Ebony',
  ruby: 'Ruby',
  sapphire: 'Sapphire',
  jade: 'Jade',
  gold: 'Gold',
}

export type PlayerStyle = {
  /** Hex override (#rrggbb); null = use the theme's color. */
  color: string | null
  icon: PieceIcon
  dice: DiceStyleId
}

export type PlayerStyles = Record<PlayerColor, PlayerStyle>

export const DEFAULT_PLAYER_STYLE: PlayerStyle = {
  color: null,
  icon: 'crown',
  dice: 'ivory',
}

export const DEFAULT_PLAYER_STYLES: PlayerStyles = {
  red: { ...DEFAULT_PLAYER_STYLE },
  blue: { ...DEFAULT_PLAYER_STYLE },
  yellow: { ...DEFAULT_PLAYER_STYLE },
  green: { ...DEFAULT_PLAYER_STYLE },
}

const HEX_RE = /^#[0-9a-f]{6}$/i

/** Quick-pick colors in the per-player panel (a custom picker is also offered). */
export const COLOR_SWATCHES: readonly string[] = [
  '#e53935', // red
  '#fb8c00', // orange
  '#fdd835', // yellow
  '#7cb342', // lime
  '#2e9d4f', // green
  '#00897b', // teal
  '#00acc1', // cyan
  '#1e6fd9', // blue
  '#8e24aa', // purple
  '#ec407a', // pink
  '#6d4c41', // brown
  '#5a5a5a', // gray
]

/** Theme palette with each player's color override applied. */
export function applyPlayerColors(
  palette: BoardPalette,
  styles: PlayerStyles,
): BoardPalette {
  const next = { ...palette }
  for (const c of PLAYER_COLORS) {
    const override = styles[c].color
    if (override) next[c] = override
  }
  return next
}

/** Dice face colors for a player (`match` derives from their color). */
export function diceColors(style: DiceStyleId, playerHex: string): DiceColors {
  if (style === 'match') {
    return {
      from: `color-mix(in srgb, ${playerHex} 70%, #ffffff)`,
      to: playerHex,
      pip: '#ffffff',
    }
  }
  return DICE_PRESETS[style]
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function parsePlayerStyle(value: unknown): PlayerStyle {
  if (!isRecord(value)) return { ...DEFAULT_PLAYER_STYLE }
  const { color, icon, dice } = value
  return {
    color: typeof color === 'string' && HEX_RE.test(color) ? color : null,
    icon: PIECE_ICONS.includes(icon as PieceIcon)
      ? (icon as PieceIcon)
      : DEFAULT_PLAYER_STYLE.icon,
    dice: DICE_STYLE_IDS.includes(dice as DiceStyleId)
      ? (dice as DiceStyleId)
      : DEFAULT_PLAYER_STYLE.dice,
  }
}

/** Lenient parse: bad/missing fields fall back to defaults (never rejects). */
export function parsePlayerStyles(value: unknown): PlayerStyles {
  const record = isRecord(value) ? value : {}
  return {
    red: parsePlayerStyle(record.red),
    blue: parsePlayerStyle(record.blue),
    yellow: parsePlayerStyle(record.yellow),
    green: parsePlayerStyle(record.green),
  }
}

/** Hex (#rrggbb) → HSL with h in degrees, s/l in 0…1. */
function hexToHsl(hex: string): { h: number; s: number; l: number } {
  const n = parseInt(hex.slice(1), 16)
  const r = ((n >> 16) & 255) / 255
  const g = ((n >> 8) & 255) / 255
  const b = (n & 255) / 255
  const max = Math.max(r, g, b)
  const min = Math.min(r, g, b)
  const l = (max + min) / 2
  const d = max - min
  if (d === 0) return { h: 0, s: 0, l }
  const s = d / (1 - Math.abs(2 * l - 1))
  let h: number
  if (max === r) h = ((g - b) / d) % 6
  else if (max === g) h = (b - r) / d + 2
  else h = (r - g) / d + 4
  return { h: (h * 60 + 360) % 360, s, l }
}

/** Plain English name for a color, for labels like "Purple wins". */
export function colorNameFromHex(hex: string): string {
  if (!HEX_RE.test(hex)) return 'Custom'
  const { h, s, l } = hexToHsl(hex)
  if (l < 0.12) return 'Black'
  if (l > 0.93) return 'White'
  if (s < 0.15) return l > 0.6 ? 'Silver' : 'Gray'
  if (h >= 15 && h < 45 && l < 0.35) return 'Brown'
  if ((h >= 345 || h < 15) && l > 0.72) return 'Pink'
  if (h < 15) return 'Red'
  if (h < 42) return 'Orange'
  if (h < 66) return 'Yellow'
  if (h < 90) return 'Lime'
  if (h < 160) return 'Green'
  if (h < 185) return 'Teal'
  if (h < 200) return 'Cyan'
  if (h < 250) return 'Blue'
  if (h < 300) return 'Purple'
  if (h < 345) return 'Pink'
  return 'Red'
}

/** Display name of a player's color: their custom color's name, else identity. */
export function playerColorName(
  color: PlayerColor,
  styles: PlayerStyles,
): string {
  const custom = styles[color].color
  if (custom) return colorNameFromHex(custom)
  return color.charAt(0).toUpperCase() + color.slice(1)
}

/** Display names for all four colors. */
export function playerColorNames(
  styles: PlayerStyles,
): Record<PlayerColor, string> {
  return {
    red: playerColorName('red', styles),
    blue: playerColorName('blue', styles),
    yellow: playerColorName('yellow', styles),
    green: playerColorName('green', styles),
  }
}
