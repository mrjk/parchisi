import { COLORS, type PlayerColor } from './constants'

/**
 * Color themes: app chrome (CSS custom properties) + board/piece palette
 * (SVG fills). Player identities stay red/blue/yellow/green; themes only
 * shift their shades.
 */
export type ThemeId = 'classic' | 'midnight' | 'tavern' | 'contrast'

export type BoardPalette = Record<PlayerColor, string> & {
  /** Plain track cell. */
  board: string
  /** Gray safe-circle cell. */
  safe: string
  /** Star inside safe cells. */
  safeStar: string
  /** Board frame + piece rim. */
  border: string
  /** Cell outlines. */
  ink: string
  /** Track numbers. */
  caseNumber: string
}

/** App-chrome CSS variables (see :root in index.css). */
export type ChromePalette = {
  bg: string
  bgMid: string
  bgGlow: string
  bgWarm: string
  /** Darkest tint used for wells / panels. */
  bgDeep: string
  /** Lifted panel tint. */
  bgPanel: string
  /** Shadow tint for gradients. */
  bgShade: string
  ink: string
  accent: string
}

export type Theme = {
  id: ThemeId
  label: string
  board: BoardPalette
  chrome: ChromePalette
}

export const THEMES: Record<ThemeId, Theme> = {
  classic: {
    id: 'classic',
    label: 'Classic felt',
    board: { ...COLORS },
    chrome: {
      bg: '#152614',
      bgMid: '#1e3520',
      bgGlow: '#2d4a30',
      bgWarm: '#243a22',
      bgDeep: '#0a120a',
      bgPanel: '#1a2e1a',
      bgShade: '#0f1a0f',
      ink: '#f5f0e6',
      accent: '#c45c26',
    },
  },
  midnight: {
    id: 'midnight',
    label: 'Midnight',
    board: {
      red: '#F0524A',
      blue: '#3D8BFF',
      yellow: '#F5C842',
      green: '#2BC46E',
      board: '#E8ECF4',
      safe: '#B8C2D6',
      safeStar: '#4A5878',
      border: '#26304A',
      ink: '#3A4560',
      caseNumber: '#8A96AE',
    },
    chrome: {
      bg: '#0f1626',
      bgMid: '#17213a',
      bgGlow: '#263a63',
      bgWarm: '#1f2445',
      bgDeep: '#070b15',
      bgPanel: '#18223d',
      bgShade: '#0a1020',
      ink: '#eef1f8',
      accent: '#d9813a',
    },
  },
  tavern: {
    id: 'tavern',
    label: 'Tavern wood',
    board: {
      red: '#C8402E',
      blue: '#2E6DB4',
      yellow: '#E3B23C',
      green: '#3E9A4E',
      board: '#F6EBD3',
      safe: '#DCC9A3',
      safeStar: '#7A5A3A',
      border: '#4E3220',
      ink: '#5A4532',
      caseNumber: '#B09A7A',
    },
    chrome: {
      bg: '#2a1a10',
      bgMid: '#3a2616',
      bgGlow: '#5a3a20',
      bgWarm: '#4a2c18',
      bgDeep: '#140c06',
      bgPanel: '#3a2414',
      bgShade: '#1c120a',
      ink: '#f7ecd9',
      accent: '#d08a3a',
    },
  },
  contrast: {
    id: 'contrast',
    label: 'High contrast',
    // Okabe-Ito hues: distinguishable with common color-vision deficiencies.
    board: {
      red: '#D55E00',
      blue: '#0072B2',
      yellow: '#F0E442',
      green: '#009E73',
      board: '#FFFFFF',
      safe: '#C8C8C8',
      safeStar: '#333333',
      border: '#1E1E1E',
      ink: '#222222',
      caseNumber: '#8A8A8A',
    },
    chrome: {
      bg: '#18181c',
      bgMid: '#222228',
      bgGlow: '#34343c',
      bgWarm: '#2a2a30',
      bgDeep: '#0b0b0d',
      bgPanel: '#26262c',
      bgShade: '#111114',
      ink: '#ffffff',
      accent: '#E69F00',
    },
  },
}

export const THEME_IDS = Object.keys(THEMES) as ThemeId[]

export const DEFAULT_THEME_ID: ThemeId = 'classic'

export function isThemeId(value: unknown): value is ThemeId {
  return typeof value === 'string' && value in THEMES
}

export function getTheme(id: ThemeId): Theme {
  return THEMES[id] ?? THEMES[DEFAULT_THEME_ID]
}

/** CSS custom properties for a theme (applied on the document root). */
export function themeCssVars(theme: Theme): Record<string, string> {
  const { chrome, board } = theme
  return {
    '--bg': chrome.bg,
    '--bg-mid': chrome.bgMid,
    '--bg-glow': chrome.bgGlow,
    '--bg-warm': chrome.bgWarm,
    '--bg-deep': chrome.bgDeep,
    '--bg-panel': chrome.bgPanel,
    '--bg-shade': chrome.bgShade,
    '--ink': chrome.ink,
    '--accent': chrome.accent,
    '--player-red': board.red,
    '--player-blue': board.blue,
    '--player-yellow': board.yellow,
    '--player-green': board.green,
  }
}
