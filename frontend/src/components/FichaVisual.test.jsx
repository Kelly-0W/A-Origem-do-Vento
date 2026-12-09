import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { api } from '../lib/api.js'
import FichaVisual from './FichaVisual.jsx'

vi.mock('../lib/api.js', () => ({
  api: {
    calcularFicha: vi.fn(),
    rolarLivre: vi.fn(),
  },
}))

vi.mock('../lib/firebase.js', () => ({ db: {} }))

vi.mock('firebase/firestore', () => ({
  doc: vi.fn(),
  serverTimestamp: vi.fn(),
  updateDoc: vi.fn(),
}))

const ficha = {
  resultado: {
    status: { vida: 10, sanidade: 10, arche: 10, defesa: 10, deslocamento_m: 9 },
    atributos_finais: { for: 0, des: 0, con: 0, int: 0, sab: 0, car: 0 },
    pericias: {},
    grau_ascensao: 0,
  },
  catalogo: { pericias: {}, sagracanticos: { deuses: {} } },
  escolhas: { poderes_escolhidos: [], habilidades_escolhidas: {} },
  interativo: true,
  personagemId: 'personagem-1',
  campanhasIds: ['campanha-1'],
}

describe('FichaVisual rolagem livre', () => {
  beforeEach(() => {
    api.rolarLivre.mockResolvedValue({
      ok: true,
      dados: {
        sucesso: true,
        rolagem: {
          tipo_registro: 'livre',
          formula: '3d8',
          valores_dados: [4, 5, 3],
          natural: 12,
          modificador: -2,
          resultado: 10,
          minimo_visual: 3,
          maximo_visual: 24,
        },
      },
    })
  })

  it('envia tipo, quantidade, bônus e contexto da campanha ao serviço de rolagem', async () => {
    render(<FichaVisual {...ficha} />)

    fireEvent.change(screen.getByLabelText('Tipo de dado'), { target: { value: '8' } })
    fireEvent.change(screen.getByLabelText('Quantidade'), { target: { value: '3' } })
    fireEvent.change(screen.getByLabelText('Bônus / penalidade'), { target: { value: '-2' } })
    fireEvent.click(screen.getByRole('button', { name: 'Rolar' }))

    await waitFor(() => {
      expect(api.rolarLivre).toHaveBeenCalledWith(expect.objectContaining({
        campanhaId: 'campanha-1',
        personagemId: 'personagem-1',
        lados: 8,
        quantidade: 3,
        modificador: -2,
      }))
    })
    expect(await screen.findAllByText('Rolando...')).toHaveLength(2)
    expect(await screen.findByText('Dado 1: 4 · Dado 2: 5 · Dado 3: 3', {}, { timeout: 3000 }))
      .toBeInTheDocument()
  })
})
