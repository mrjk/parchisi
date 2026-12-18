import { createContext, useContext } from 'react'
import { DEFAULT_THEME_ID, THEMES, type BoardPalette } from '../game/themes'

/** Board/piece palette of the active theme (SVG fills need real colors). */
export const BoardPaletteContext = createContext<BoardPalette>(
  THEMES[DEFAULT_THEME_ID].board,
)

export function useBoardPalette(): BoardPalette {
  return useContext(BoardPaletteContext)
}
