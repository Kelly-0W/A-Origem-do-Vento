import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { api } from '../lib/api.js'
import PoderDetalhe from './PoderDetalhe.jsx'

vi.mock('../lib/api.js', () => ({
  api: { rolarPoder: vi.fn() },
}))

describe('PoderDetalhe', () => {
  beforeEach(() => {
    api.rolarPoder.mockResolvedValue({
      ok: true,
      dados: {
        sucesso: true,
        rolagem: {
          tipo_efeito: 'dano',
          valores_dados: [5, 7],
          natural: 12,
          modificador: 3,
          resultado: 15,
          formula: '2d8 + Luta',
          minimo_visual: 2,
          maximo_visual: 16,
        },
      },
    })
  })

  it('envia a opção selecionada ao servidor e mostra o resultado', async () => {
    render(
      <PoderDetalhe
        p={{ nome: 'Vento Cortante', descricao: 'Um corte de vento.', dano: { dados: '2d8', tipo: 'corte', atributo_bonus: 'luta' } }}
        catalogoPericias={{ luta: { nome: 'Luta' } }}
        interativo
        contextoRolagem={{ campanhaId: 'campanha-1', personagemId: 'personagem-1', poderId: 'vento-cortante' }}
      />
    )

    fireEvent.click(screen.getByRole('button', { name: 'Rolar dano' }))

    await waitFor(() => {
      expect(api.rolarPoder).toHaveBeenCalledWith(expect.objectContaining({
        campanhaId: 'campanha-1',
        personagemId: 'personagem-1',
        poderId: 'vento-cortante',
        componenteId: 'dano',
      }))
    })
    expect(screen.getByText('Rolando...')).toBeInTheDocument()
    expect(await screen.findByText('Dano: 15', {}, { timeout: 3000 })).toBeInTheDocument()
    expect(screen.getByText((texto) => texto.includes('Dado 1: 5') && texto.includes('Dado 2: 7'))).toBeInTheDocument()
  })
})
