import { render, screen } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import HistoricoRolagens from './HistoricoRolagens.jsx'

vi.mock('../lib/firebase.js', () => ({ db: {} }))

vi.mock('../lib/api.js', () => ({
  api: {
    excluirRolagem: vi.fn(),
    limparRolagens: vi.fn(),
  },
}))

vi.mock('firebase/firestore', () => ({
  collection: vi.fn(),
  limit: vi.fn(),
  onSnapshot: vi.fn((_consulta, aoReceber) => {
    aoReceber({
      docs: [{
        id: 'rolagem-1',
        data: () => ({
          tipo_registro: 'livre',
          personagem_nome: 'Personagem de teste',
          formula: '2d6',
          valores_dados: [3, 5],
          natural: 8,
          modificador: 2,
          resultado: 10,
          created_at: null,
        }),
      }],
    })
    return vi.fn()
  }),
  orderBy: vi.fn(),
  query: vi.fn(),
}))

describe('HistoricoRolagens', () => {
  it('mostra o valor de cada dado em rolagens livres', async () => {
    render(
      <HistoricoRolagens
        campanhaId="campanha-1"
        ehMestre={false}
        usuario={{ uid: 'user-1' }}
        catalogo={{ pericias: {} }}
      />
    )

    expect(await screen.findByText((texto) =>
      texto.includes('Dado 1: 3') && texto.includes('Dado 2: 5')
    )).toBeInTheDocument()
  })
})
