import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import WinScreen from './WinScreen'

describe('WinScreen', () => {
  it('announces the winner by their custom color name', () => {
    render(
      <WinScreen
        standings={['yellow', 'red']}
        colorNames={{ yellow: 'Purple' }}
        onNewGame={() => {}}
      />,
    )
    expect(screen.getByText(/Purple wins/)).toBeInTheDocument()
    expect(screen.queryByText(/yellow wins/i)).toBeNull()
    const rows = screen.getAllByRole('listitem').map((li) => li.textContent)
    expect(rows).toEqual(['1. Purple', '2. Red'])
  })
})
