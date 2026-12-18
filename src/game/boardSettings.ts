import { TRACK_LENGTH } from './constants'
import { HOME_COLOR_COMBO_COUNT } from './homeSeats'
import { DEFAULT_THEME_ID, type ThemeId } from './themes'
import { DEFAULT_PLAYER_STYLES, type PlayerStyles } from './playerStyles'

export type CaseNumberMode = 'normal' | 'multi'

/**
 * UI shift 1 applies this former absolute label on physical cell 1
 * (“14 is the new zero”).
 */
export const CASE_NUMBER_SHIFT_ORIGIN = 14

/** Middle-band shrink slider range (0 = current layout; ~arm/home edge at max). */
export const MIDDLE_SHRINK_MAX = 43

/** Piece-move animation speed slider (higher = faster). Default is 1× duration. */
export const ANIMATION_SPEED_MIN = 1
export const ANIMATION_SPEED_MAX = 10
export const ANIMATION_SPEED_DEFAULT = 5

export type BoardSettings = {
  caseNumbers: CaseNumberMode
  /**
   * UI shift 1…TRACK_LENGTH. Value 1 is the default (“zero”) and maps to
   * CASE_NUMBER_SHIFT_ORIGIN on physical cell 1.
   */
  caseNumberShift: number
  /** Home color permutation index (1 … HOME_COLOR_COMBO_COUNT); 1 is default. */
  homeColorCombo: number
  /**
   * How much to shrink the center goal square (0…MIDDLE_SHRINK_MAX).
   * 0 keeps the current layout; higher values enlarge track cases.
   * Settings UI shows the inverse as a percent (default max → 0%).
   */
  middleShrink: number
  /**
   * Piece animation speed (ANIMATION_SPEED_MIN…ANIMATION_SPEED_MAX).
   * ANIMATION_SPEED_DEFAULT is normal; higher values move pieces faster.
   */
  animationSpeed: number
  /** When true, Roll opens a picker instead of using random dice. */
  debugMode: boolean
  /** When true, play game sound effects. */
  soundEnabled: boolean
  /**
   * Neness Mode: larger hit targets for bigger fingers.
   * When true, tapping the current player’s nest yard rolls (while waiting
   * for a roll), and playable pieces use an expanded selection radius.
   */
  easyRoll: boolean
  /**
   * Speedfast: auto-apply when there is exactly one unique legal move.
   * Human still rolls; does not shorten anim/pause timings. Default off.
   */
  speedfast: boolean
  /**
   * Easy entropy: after prolonged nest-stuck turns, force a nest-exit face
   * on the next roll. House-rule RNG bias; default off.
   */
  easyEntropy: boolean
  /** Color theme (app chrome + board palette). */
  theme: ThemeId
  /** Per-player cosmetics (piece color / icon / dice), keyed by color. */
  playerStyles: PlayerStyles
}

export const DEFAULT_BOARD_SETTINGS: BoardSettings = {
  caseNumbers: 'normal',
  caseNumberShift: 1,
  homeColorCombo: 1,
  middleShrink: MIDDLE_SHRINK_MAX,
  animationSpeed: ANIMATION_SPEED_DEFAULT,
  debugMode: false,
  soundEnabled: true,
  easyRoll: true,
  speedfast: false,
  easyEntropy: false,
  theme: DEFAULT_THEME_ID,
  playerStyles: DEFAULT_PLAYER_STYLES,
}

/** Display label for a physical track cell given the UI shift setting. */
export function shiftedCaseNumber(
  physical: number,
  caseNumberShift: number,
): number {
  const offset =
    (caseNumberShift - 1 + (CASE_NUMBER_SHIFT_ORIGIN - 1)) % TRACK_LENGTH
  return ((physical - 1 + offset) % TRACK_LENGTH) + 1
}

export { HOME_COLOR_COMBO_COUNT }
