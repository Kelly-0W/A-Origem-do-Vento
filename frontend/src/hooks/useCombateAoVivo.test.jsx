import { act, cleanup, renderHook } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

const mocks = vi.hoisted(() => ({ listeners: [] }))
vi.mock('firebase/firestore', () => ({
  collection: (_db, nome) => nome,
  where: (campo, op, valor) => ({ campo, op, valor }),
  query: (colecao, filtro) => ({ colecao, filtro }),
  onSnapshot: (consulta, sucesso, falha) => {
    const listener = { ...consulta, sucesso, falha }
    mocks.listeners.push(listener)
    return () => {}
  },
  doc: vi.fn(), runTransaction: vi.fn(), serverTimestamp: vi.fn(),
}))
vi.mock('../lib/firebase.js', () => ({ db: {} }))
vi.mock('../lib/api.js', () => ({ api: {} }))
import { useCombateAoVivo } from './useCombateAoVivo.js'

function snapshot(docs) {
  return { docs: docs.map(([id, dados]) => ({ id, data: () => dados })) }
}

describe('leitura de encontros', () => {
  beforeEach(() => { mocks.listeners.length = 0 })
  afterEach(cleanup)

  it('carrega encontros antigos do mestre mesmo sem campanha_id', () => {
    const { result } = renderHook(() => useCombateAoVivo('m1'))
    const campanhas = mocks.listeners.filter((l) => l.colecao === 'campanhas')
    act(() => {
      campanhas[0].sucesso(snapshot([]))
      campanhas[1].sucesso(snapshot([]))
    })
    const mestre = mocks.listeners.find((l) => l.colecao === 'encontros' && l.filtro.campo === 'mestre_id')
    act(() => mestre.sucesso(snapshot([['antigo', { mestre_id: 'm1', nome: 'Runa' }]])))
    expect(result.current.encontros[0].nome).toBe('Runa')
  })

  it('mantém a lista do mestre quando outra consulta falha', () => {
    const { result } = renderHook(() => useCombateAoVivo('m1'))
    const campanhas = mocks.listeners.filter((l) => l.colecao === 'campanhas')
    act(() => {
      campanhas[0].sucesso(snapshot([['c1', { mestre_id: 'm1' }]]))
      campanhas[1].sucesso(snapshot([['c2', { mestre_id: 'outro' }]]))
    })
    const encontros = mocks.listeners.filter((l) => l.colecao === 'encontros')
    act(() => {
      encontros.find((l) => l.filtro.campo === 'mestre_id').sucesso(snapshot([['e1', { nome: 'Encontro' }]]))
      encontros.find((l) => l.filtro.campo === 'campanha_id').falha()
    })
    expect(result.current.encontros).toHaveLength(1)
    expect(result.current.erro).toBeTruthy()
  })

})
