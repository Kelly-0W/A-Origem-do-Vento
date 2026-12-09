import { describe, expect, it } from 'vitest'
import { extrairOpcoesRolagemPoder } from './formulasPoder.js'

const pericias = {
  luta: { nome: 'Luta' },
  misticismo: { nome: 'Misticismo' },
}

describe('extrairOpcoesRolagemPoder', () => {
  it('inclui fórmulas estruturadas válidas e expressões de dano e cura explícitas', () => {
    const opcoes = extrairOpcoesRolagemPoder({
      dano: { dados: '2d8', tipo: 'corte', atributo_bonus: 'luta' },
      dano_secundario: { dados: '1d6', tipo: 'cura', atributo_bonus: 'misticismo' },
      descricao: 'Causa 1d4 de dano e recupera 1d6 pontos de vida.',
    }, pericias)

    expect(opcoes.map(({ id, tipo }) => [id, tipo])).toEqual([
      ['dano', 'dano'],
      ['dano_secundario', 'cura'],
      ['descricao_0', 'dano'],
      ['descricao_1', 'cura'],
    ])
  })

  it('omite fórmulas inválidas ou sem contexto inequívoco de dano ou cura', () => {
    const opcoes = extrairOpcoesRolagemPoder({
      dano: { dados: '21d8', tipo: 'corte' },
      dano_secundario: { dados: '1d6', tipo: 'corte', atributo_bonus: 'pericia_inexistente' },
      descricao: 'Uma expressão 1d8 sem dizer se causa dano ou recupera vida.',
    }, pericias)

    expect(opcoes).toEqual([])
  })
})
