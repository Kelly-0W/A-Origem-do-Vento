import { fireEvent, render, screen } from '@testing-library/react'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { api } from '../lib/api.js'
import CampanhaDetalhe from './CampanhaDetalhe.jsx'
import { getDoc, getDocs } from 'firebase/firestore'

vi.mock('../context/AuthContext.jsx', () => {
  const usuario = { uid: 'user-1' }
  return { useAuth: () => ({ usuario }) }
})

vi.mock('../lib/firebase.js', () => ({ db: {} }))

vi.mock('firebase/firestore', () => ({
  arrayRemove: vi.fn(),
  arrayUnion: vi.fn(),
  collection: vi.fn((...args) => args),
  doc: vi.fn((...args) => args),
  getDoc: vi.fn(),
  getDocs: vi.fn(),
  query: vi.fn(),
  serverTimestamp: vi.fn(),
  updateDoc: vi.fn(),
  where: vi.fn(),
}))

vi.mock('../lib/api.js', () => ({
  api: {
    buscarBiblioteca: vi.fn(),
    buscarParticipantesCampanha: vi.fn(),
  },
}))

vi.mock('../components/PainelMestre.jsx', () => ({
  default: () => <div data-testid="master-panel">Painel do Mestre</div>,
}))

vi.mock('../components/SecaoPersonagensCampanha.jsx', () => ({
  default: () => <div data-testid="table-content">Conteúdo da mesa</div>,
}))

vi.mock('../components/HomebrewCampanha.jsx', () => ({
  default: () => <div data-testid="homebrew-content">Conteúdo Homebrew</div>,
}))

vi.mock('../components/HistoricoRolagens.jsx', () => ({
  default: () => <div data-testid="records-content">Histórico de rolagens</div>,
}))

describe('CampanhaDetalhe abas', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    getDoc.mockResolvedValue({
      id: 'campaign-1',
      exists: () => true,
      data: () => ({
        nome: 'Mesa de teste',
        mestre_id: 'user-1',
        jogadores_uids: [],
        codigo_convite: 'convite',
      }),
    })
    getDocs.mockResolvedValue({ docs: [] })
    api.buscarBiblioteca.mockResolvedValue({ dados: { itens: {} } })
    api.buscarParticipantesCampanha.mockResolvedValue({ dados: { itens: [] } })
  })

  it('mantém o histórico em uma aba separada da Mesa e do Homebrew', async () => {
    render(
      <MemoryRouter initialEntries={['/campanhas/campaign-1']}>
        <Routes>
          <Route path="/campanhas/:id" element={<CampanhaDetalhe />} />
        </Routes>
      </MemoryRouter>
    )

    expect(await screen.findByTestId('table-content')).toBeInTheDocument()
    expect(screen.queryByTestId('records-content')).not.toBeInTheDocument()

    fireEvent.click(screen.getByRole('button', { name: 'Registros' }))
    expect(await screen.findByTestId('records-content')).toBeInTheDocument()
    expect(screen.queryByTestId('table-content')).not.toBeInTheDocument()

    fireEvent.click(screen.getByRole('button', { name: 'Homebrew' }))
    expect(await screen.findByTestId('homebrew-content')).toBeInTheDocument()
    expect(screen.queryByTestId('records-content')).not.toBeInTheDocument()
  })
})
