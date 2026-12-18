import { describe, expect, it } from 'vitest'
import {
  DEFAULT_PLAYER_STYLES,
  COLOR_SWATCHES,
  applyPlayerColors,
  colorNameFromHex,
  playerColorName,
  diceColors,
  parsePlayerStyles,
} from './playerStyles'
import { THEMES } from './themes'

describe('parsePlayerStyles', () => {
  it('falls back to defaults for missing or malformed data', () => {
    expect(parsePlayerStyles(undefined)).toEqual(DEFAULT_PLAYER_STYLES)
    expect(parsePlayerStyles('nope')).toEqual(DEFAULT_PLAYER_STYLES)
  })

  it('keeps valid fields and drops invalid ones per player', () => {
    const parsed = parsePlayerStyles({
      red: { color: '#123abc', icon: 'heart', dice: 'gold' },
      blue: { color: 'red', icon: 'skull', dice: 'plaid' },
    })
    expect(parsed.red).toEqual({ color: '#123abc', icon: 'heart', dice: 'gold' })
    expect(parsed.blue).toEqual(DEFAULT_PLAYER_STYLES.blue)
    expect(parsed.green).toEqual(DEFAULT_PLAYER_STYLES.green)
  })
})

describe('applyPlayerColors', () => {
  it('overrides only players with a custom color', () => {
    const base = THEMES.classic.board
    const palette = applyPlayerColors(base, {
      ...DEFAULT_PLAYER_STYLES,
      green: { ...DEFAULT_PLAYER_STYLES.green, color: '#ff00ff' },
    })
    expect(palette.green).toBe('#ff00ff')
    expect(palette.red).toBe(base.red)
    expect(palette.board).toBe(base.board)
  })
})

describe('diceColors', () => {
  it('derives the match style from the player color', () => {
    expect(diceColors('match', '#00ff00').to).toBe('#00ff00')
    expect(diceColors('ivory', '#00ff00').to).not.toBe('#00ff00')
  })
})

describe('colorNameFromHex / playerColorName', () => {
  it('names common custom colors', () => {
    expect(colorNameFromHex('#9b30ff')).toBe('Purple')
    expect(colorNameFromHex('#ff8800')).toBe('Orange')
    expect(colorNameFromHex('#ff69b4')).toBe('Pink')
    expect(colorNameFromHex('#000000')).toBe('Black')
    expect(colorNameFromHex('#808080')).toBe('Gray')
    expect(colorNameFromHex('#00a0ff')).toBe('Blue')
    expect(colorNameFromHex('#7b3f00')).toBe('Brown')
  })

  it('uses the identity name without a custom color', () => {
    expect(playerColorName('yellow', DEFAULT_PLAYER_STYLES)).toBe('Yellow')
    const styles = {
      ...DEFAULT_PLAYER_STYLES,
      yellow: { ...DEFAULT_PLAYER_STYLES.yellow, color: '#9b30ff' },
    }
    expect(playerColorName('yellow', styles)).toBe('Purple')
  })
})

describe('COLOR_SWATCHES', () => {
  it('each quick-pick color has its own name', () => {
    const names = COLOR_SWATCHES.map(colorNameFromHex)
    expect(new Set(names).size).toBe(COLOR_SWATCHES.length)
    expect(names).not.toContain('Custom')
  })
})
