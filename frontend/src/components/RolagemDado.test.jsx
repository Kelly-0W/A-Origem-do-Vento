import { act, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import RolagemDado from './RolagemDado.jsx'

describe('RolagemDado', () => {
  afterEach(() => {
    vi.useRealTimers()
    vi.restoreAllMocks()
  })

  it('anima números aleatórios e só então para no resultado real', () => {
    vi.useFakeTimers()
    vi.spyOn(Math, 'random').mockReturnValue(0.2)
    const onAnimacaoConcluida = vi.fn()

    render(
      <RolagemDado
        resultado={{ natural: 14 }}
        onAnimacaoConcluida={onAnimacaoConcluida}
      />
    )

    expect(screen.getByText('5')).toBeInTheDocument()
    expect(onAnimacaoConcluida).not.toHaveBeenCalled()

    act(() => vi.advanceTimersByTime(1800))

    expect(screen.getByText('14')).toBeInTheDocument()
    expect(onAnimacaoConcluida).toHaveBeenCalledOnce()
  })
})
