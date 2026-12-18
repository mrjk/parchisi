import {
  ANIMATION_SPEED_MAX,
  ANIMATION_SPEED_MIN,
  MIDDLE_SHRINK_MAX,
  type BoardSettings,
  type CaseNumberMode,
} from '../game/boardSettings'
import { HOME_COLOR_COMBO_COUNT } from '../game/homeSeats'
import { TRACK_LENGTH } from '../game/constants'
import { THEMES, THEME_IDS, type ThemeId } from '../game/themes'
import DialogWindow from './DialogWindow'

type Props = {
  settings: BoardSettings
  onChange: (next: BoardSettings) => void
  onClose: () => void
}

export default function SettingsBox({ settings, onChange, onClose }: Props) {
  const setHomeCombo = (homeColorCombo: number) =>
    onChange({ ...settings, homeColorCombo })

  const nextHomeCombo =
    (settings.homeColorCombo % HOME_COLOR_COMBO_COUNT) + 1

  /** UI: 0% = max shrink (default); 100% = no shrink. Stored value unchanged. */
  const middleShrinkUi = MIDDLE_SHRINK_MAX - settings.middleShrink
  const middleShrinkPercent = Math.round(
    (middleShrinkUi / MIDDLE_SHRINK_MAX) * 100,
  )

  return (
    <DialogWindow
      title="Board settings"
      titleId="settings-title"
      onClose={onClose}
      closeLabel="Close settings"
    >
      <div className="settings-body">
        <fieldset className="settings-box">
          <div className="settings-item">
            <label className="settings-row">
              <span className="settings-label">Theme</span>
              <select
                value={settings.theme}
                onChange={(e) =>
                  onChange({
                    ...settings,
                    theme: e.target.value as ThemeId,
                  })
                }
              >
                {THEME_IDS.map((id) => (
                  <option key={id} value={id}>
                    {THEMES[id].label}
                  </option>
                ))}
              </select>
            </label>
            <p className="settings-hint">
              Board, pieces and table colors. High contrast uses
              colorblind-friendly hues.
            </p>
          </div>

          <div className="settings-item">
            <label className="settings-row">
              <span className="settings-label">Case number orientation</span>
              <select
                value={settings.caseNumbers}
                onChange={(e) =>
                  onChange({
                    ...settings,
                    caseNumbers: e.target.value as CaseNumberMode,
                  })
                }
              >
                <option value="normal">normal</option>
                <option value="multi">multi</option>
              </select>
            </label>
            <p className="settings-hint">
              Tired of excessive head rotations? You need to try this.
            </p>
          </div>

          <div className="settings-item">
            <label className="settings-row">
              <span className="settings-label">Sound</span>
              <input
                type="checkbox"
                checked={settings.soundEnabled}
                onChange={(e) =>
                  onChange({
                    ...settings,
                    soundEnabled: e.target.checked,
                  })
                }
              />
            </label>
            <p className="settings-hint">
              You may want to keep that on - not too loud, of course.
            </p>
          </div>

          <div className="settings-item">
            <label className="settings-row">
              <span className="settings-label">
                Animation speed
                <span className="settings-value">{settings.animationSpeed}</span>
              </span>
              <input
                type="range"
                min={ANIMATION_SPEED_MIN}
                max={ANIMATION_SPEED_MAX}
                value={settings.animationSpeed}
                onChange={(e) =>
                  onChange({
                    ...settings,
                    animationSpeed: Number(e.target.value),
                  })
                }
              />
            </label>
            <p className="settings-hint">
              Make it slower if you&apos;re too slow.
            </p>
          </div>

          <div className="settings-item">
            <label className="settings-row">
              <span className="settings-label">Neness Mode</span>
              <input
                type="checkbox"
                checked={settings.easyRoll}
                onChange={(e) =>
                  onChange({
                    ...settings,
                    easyRoll: e.target.checked,
                  })
                }
              />
            </label>
            <p className="settings-hint">
              Larger roll and piece targets for bigger fingers: tap your nest or
              your deck when it is time to roll; pieces are easier to select.
            </p>
          </div>

          <div className="settings-item">
            <label className="settings-row">
              <span className="settings-label">Speedfast</span>
              <input
                type="checkbox"
                checked={settings.speedfast}
                onChange={(e) =>
                  onChange({
                    ...settings,
                    speedfast: e.target.checked,
                  })
                }
              />
            </label>
            <p className="settings-hint">
              Auto-plays when there is only one legal move. You still roll; waits
              for a real choice (multiple pieces or die spends).
            </p>
          </div>

          <div className="settings-item">
            <label className="settings-row">
              <span className="settings-label">Easy entropy</span>
              <input
                type="checkbox"
                checked={settings.easyEntropy}
                onChange={(e) =>
                  onChange({
                    ...settings,
                    easyEntropy: e.target.checked,
                  })
                }
              />
            </label>
            <p className="settings-hint">
              After 3 turns stuck with pieces still in the nest (none or one on
              the board, or no legal moves), the next roll includes a 5 so a
              piece can leave. Biases RNG toward catch-up; not classic fair dice.
            </p>
          </div>
        </fieldset>

        <details className="settings-advanced">
          <summary className="settings-advanced-summary">Advanced</summary>
          <fieldset className="settings-box settings-advanced-body">
            <div className="settings-item">
              <label className="settings-row">
                <span className="settings-label">Debug mode</span>
                <input
                  type="checkbox"
                  checked={settings.debugMode}
                  onChange={(e) =>
                    onChange({
                      ...settings,
                      debugMode: e.target.checked,
                    })
                  }
                />
              </label>
              <p className="settings-hint">
                Roll opens a dice picker instead of a random roll.
              </p>
            </div>

            <div className="settings-item">
              <label className="settings-row">
                <span className="settings-label">
                  Number shift
                  <span className="settings-value">
                    {settings.caseNumberShift}
                  </span>
                </span>
                <input
                  type="range"
                  min={1}
                  max={TRACK_LENGTH}
                  value={settings.caseNumberShift}
                  onChange={(e) =>
                    onChange({
                      ...settings,
                      caseNumberShift: Number(e.target.value),
                    })
                  }
                />
              </label>
            </div>

            <div className="settings-item">
              <label className="settings-row">
                <span className="settings-label">
                  Middle shrink
                  <span className="settings-value">{middleShrinkPercent}%</span>
                </span>
                <input
                  type="range"
                  min={0}
                  max={MIDDLE_SHRINK_MAX}
                  value={middleShrinkUi}
                  onChange={(e) =>
                    onChange({
                      ...settings,
                      middleShrink: MIDDLE_SHRINK_MAX - Number(e.target.value),
                    })
                  }
                />
              </label>
            </div>

            <div className="settings-item">
              <div className="settings-row">
                <label className="settings-label" htmlFor="home-color-combo">
                  Home colors
                  <span className="settings-value">
                    {settings.homeColorCombo}/{HOME_COLOR_COMBO_COUNT}
                  </span>
                </label>
                <div className="settings-controls">
                  <input
                    id="home-color-combo"
                    type="range"
                    min={1}
                    max={HOME_COLOR_COMBO_COUNT}
                    value={settings.homeColorCombo}
                    onChange={(e) => setHomeCombo(Number(e.target.value))}
                  />
                  <button
                    type="button"
                    className="settings-btn"
                    onClick={() => setHomeCombo(nextHomeCombo)}
                  >
                    Swap
                  </button>
                </div>
              </div>
            </div>
          </fieldset>
        </details>
      </div>

      <button type="button" className="play-btn settings-done-btn" onClick={onClose}>
        Done
      </button>
    </DialogWindow>
  )
}
