import type { CSSProperties } from 'react'
import {
  COLOR_SWATCHES,
  DICE_STYLE_IDS,
  DICE_STYLE_LABELS,
  PIECE_ICONS,
  PIECE_ICON_LABELS,
  colorNameFromHex,
  diceColors,
  type PlayerStyle,
} from '../game/playerStyles'
import PieceIconShape from './PieceIconShape'

type Props = {
  playerNumber: number
  style: PlayerStyle
  /** Theme color for this player (what "Reset" goes back to). */
  themeColor: string
  /** Display name of the current color (e.g. "Yellow", "Purple"). */
  colorName: string
  /** Effective colors of the other players (their swatches are disabled). */
  otherColors: readonly string[]
  onChange: (next: PlayerStyle) => void
  onClose: () => void
}

const same = (a: string, b: string) => a.toLowerCase() === b.toLowerCase()

/**
 * Non-modal per-player cosmetics panel, anchored to that player's desk.
 * Several can be open at once; the game keeps running underneath.
 */
export default function PlayerStylePanel({
  playerNumber,
  style,
  themeColor,
  colorName,
  otherColors,
  onChange,
  onClose,
}: Props) {
  const hex = style.color ?? themeColor
  const update = (patch: Partial<PlayerStyle>) => onChange({ ...style, ...patch })
  const takenBy = (c: string) => otherColors.some((o) => same(o, c))

  return (
    <div
      className="player-style-pop"
      role="group"
      aria-label={`Player ${playerNumber} look`}
    >
      <div className="player-style-pop-head">
        <span className="player-style-pop-title">
          Player {playerNumber}
          <span className="player-style-name">{colorName}</span>
        </span>
        <button
          type="button"
          className="player-style-pop-close"
          aria-label={`Close Player ${playerNumber} look`}
          onClick={onClose}
        >
          ×
        </button>
      </div>

      <div
        className="player-style-options player-style-swatches"
        role="radiogroup"
        aria-label="Color"
      >
        <button
          type="button"
          role="radio"
          aria-checked={style.color === null}
          className="player-style-swatch-btn player-style-swatch-btn--reset"
          style={{ background: themeColor }}
          title="Theme color"
          aria-label="Theme color"
          disabled={style.color !== null && takenBy(themeColor)}
          onClick={() => update({ color: null })}
        >
          ↺
        </button>
        {COLOR_SWATCHES.map((c) => {
          const taken = takenBy(c)
          return (
            <button
              key={c}
              type="button"
              role="radio"
              aria-checked={style.color !== null && same(hex, c)}
              className="player-style-swatch-btn"
              style={{ background: c }}
              title={taken ? `${colorNameFromHex(c)} (taken)` : colorNameFromHex(c)}
              aria-label={colorNameFromHex(c)}
              disabled={taken}
              onClick={() => update({ color: c })}
            />
          )
        })}
        <label
          className="player-style-swatch-btn player-style-swatch-btn--custom"
          title="Custom color"
        >
          <span aria-hidden>+</span>
          <input
            type="color"
            aria-label="Custom color"
            value={hex.toLowerCase()}
            onChange={(e) => update({ color: e.target.value })}
          />
        </label>
      </div>
      {otherColors.some((o) => same(o, hex)) ? (
        <p className="player-style-warn">Another player has this color.</p>
      ) : null}

      <div
        className="player-style-options"
        role="radiogroup"
        aria-label="Piece icon"
      >
        {PIECE_ICONS.map((icon) => (
          <button
            key={icon}
            type="button"
            role="radio"
            aria-checked={style.icon === icon}
            title={PIECE_ICON_LABELS[icon]}
            aria-label={PIECE_ICON_LABELS[icon]}
            className="player-style-option"
            onClick={() => update({ icon })}
          >
            <svg viewBox="-1.2 -1.2 2.4 2.4" aria-hidden>
              <circle
                r={1}
                fill={hex}
                stroke="rgb(0 0 0 / 45%)"
                strokeWidth={0.16}
              />
              {icon === 'none' ? (
                // Plain pieces: a "no icon" slash so it doesn't look broken.
                <line
                  x1={-0.55}
                  y1={0.55}
                  x2={0.55}
                  y2={-0.55}
                  stroke="#FFFFFF"
                  strokeWidth={0.16}
                  strokeLinecap="round"
                  opacity={0.85}
                />
              ) : (
                <PieceIconShape icon={icon} r={1} />
              )}
            </svg>
          </button>
        ))}
      </div>

      <div className="player-style-options" role="radiogroup" aria-label="Dice">
        {DICE_STYLE_IDS.map((id) => {
          const dc = diceColors(id, hex)
          return (
            <button
              key={id}
              type="button"
              role="radio"
              aria-checked={style.dice === id}
              title={DICE_STYLE_LABELS[id]}
              aria-label={DICE_STYLE_LABELS[id]}
              className="player-style-option"
              onClick={() => update({ dice: id })}
            >
              <span
                className="player-style-die"
                style={
                  {
                    '--die-face-from': dc.from,
                    '--die-face-to': dc.to,
                    '--die-pip': dc.pip,
                  } as CSSProperties
                }
                aria-hidden
              >
                <span />
                <span />
              </span>
            </button>
          )
        })}
      </div>
    </div>
  )
}
