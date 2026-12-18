import { fireEvent, render, screen } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import PlayerDice from './PlayerDice'
import { DEFAULT_PLAYER_STYLE, diceColors } from '../game/playerStyles'

describe('PlayerDice', () => {
  it('exposes the player dice colors to every die state', () => {
    const colors = diceColors('ruby', '#ea4936')
    const { container } = render(
      <PlayerDice
        seat="se"
        color="red"
        playerNumber={1}
        isActive={false}
        phase="rolling"
        lastRoll={[3, 5]}
        remainingDice={[]}
        showSpent={false}
        dimPrevious
        consecutiveDoubles={0}
        isRolling={false}
        allowRoll
        diceColors={colors}
        onRoll={() => {}}
      />,
    )
    const slot = container.querySelector<HTMLElement>('.board-dice-slot')!
    // Base vars drive the spent / dimmed / empty tints in index.css.
    expect(slot.style.getPropertyValue('--dice-from')).toBe(colors.from)
    expect(slot.style.getPropertyValue('--dice-to')).toBe(colors.to)
    expect(slot.style.getPropertyValue('--die-pip')).toBe(colors.pip)
    expect(container.querySelectorAll('.die-face--dimmed').length).toBe(2)
  })

  it('avatar opens a non-blocking look panel; rolling still works', () => {
    const onRoll = vi.fn()
    const onChange = vi.fn()
    render(
      <PlayerDice
        seat="se"
        color="yellow"
        playerNumber={2}
        isActive
        phase="rolling"
        lastRoll={null}
        remainingDice={[]}
        showSpent={false}
        dimPrevious={false}
        consecutiveDoubles={0}
        isRolling={false}
        allowRoll
        styleEdit={{
          style: DEFAULT_PLAYER_STYLE,
          themeColor: '#fac61f',
          colorName: 'Yellow',
          otherColors: ['#8e24aa'],
          onChange,
        }}
        onRoll={onRoll}
      />,
    )
    const avatar = screen.getByRole('button', {
      name: 'Player 2: change color, icon and dice',
    })
    fireEvent.click(avatar)
    // Opening the panel must not roll (the avatar sits in the roll row).
    expect(onRoll).not.toHaveBeenCalled()
    expect(screen.getByRole('group', { name: 'Player 2 look' })).toBeInTheDocument()

    // Not modal: the roll target is still usable with the panel open.
    fireEvent.click(screen.getByRole('button', { name: 'Player 2: roll dice' }))
    expect(onRoll).toHaveBeenCalledTimes(1)

    fireEvent.click(screen.getByRole('radio', { name: 'Blue' }))
    expect(onChange).toHaveBeenCalledWith({ ...DEFAULT_PLAYER_STYLE, color: '#1e6fd9' })
    // Another player's color can't be picked.
    expect(screen.getByRole('radio', { name: 'Purple' })).toBeDisabled()

    fireEvent.click(screen.getByRole('button', { name: 'Close Player 2 look' }))
    expect(screen.queryByRole('group', { name: 'Player 2 look' })).toBeNull()
  })
})
